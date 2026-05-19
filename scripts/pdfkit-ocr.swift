import Foundation
import PDFKit
import Vision
import AppKit
import CoreGraphics

guard CommandLine.arguments.count >= 2 else {
  fputs("Usage: pdfkit-ocr.swift <pdf-path> [max-pages]\n", stderr)
  exit(1)
}

let pdfPath = CommandLine.arguments[1]
let maxPages = CommandLine.arguments.count >= 3 ? max(Int(CommandLine.arguments[2]) ?? 12, 1) : 12
let url = URL(fileURLWithPath: pdfPath)

guard let document = PDFDocument(url: url) else {
  fputs("Failed to open PDF.\n", stderr)
  exit(2)
}

var allText: [String] = []

for pageIndex in 0..<min(document.pageCount, maxPages) {
  guard let page = document.page(at: pageIndex) else { continue }
  guard let cgImage = renderPage(page) else { continue }

  let request = VNRecognizeTextRequest()
  request.recognitionLevel = .accurate
  request.usesLanguageCorrection = true
  request.recognitionLanguages = ["zh-Hans", "en-US"]

  let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])
  do {
    try handler.perform([request])
  } catch {
    continue
  }

  let pageText = (request.results ?? [])
    .compactMap { observation in
      observation.topCandidates(1).first?.string
    }
    .joined(separator: "\n")
    .trimmingCharacters(in: .whitespacesAndNewlines)

  if !pageText.isEmpty {
    allText.append(pageText)
  }
}

let output = allText.joined(separator: "\n\n").trimmingCharacters(in: .whitespacesAndNewlines)
guard !output.isEmpty else {
  fputs("No OCR text.\n", stderr)
  exit(3)
}

print(output)

func renderPage(_ page: PDFPage) -> CGImage? {
  let pageRect = page.bounds(for: .mediaBox)
  let targetWidth: CGFloat = 1600
  let scale = max(2.0, targetWidth / max(pageRect.width, 1))
  let width = max(Int(pageRect.width * scale), 1)
  let height = max(Int(pageRect.height * scale), 1)

  guard let context = CGContext(
    data: nil,
    width: width,
    height: height,
    bitsPerComponent: 8,
    bytesPerRow: 0,
    space: CGColorSpaceCreateDeviceRGB(),
    bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
  ) else {
    return nil
  }

  context.setFillColor(NSColor.white.cgColor)
  context.fill(CGRect(x: 0, y: 0, width: width, height: height))
  context.saveGState()
  context.translateBy(x: 0, y: CGFloat(height))
  context.scaleBy(x: scale, y: -scale)
  page.draw(with: .mediaBox, to: context)
  context.restoreGState()
  return context.makeImage()
}
