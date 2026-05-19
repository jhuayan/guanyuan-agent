import Foundation
import Vision
import AppKit

guard CommandLine.arguments.count >= 2 else {
  fputs("Usage: image-ocr.swift <image-path>\n", stderr)
  exit(1)
}

let imagePath = CommandLine.arguments[1]
let imageURL = URL(fileURLWithPath: imagePath)

guard
  let image = NSImage(contentsOf: imageURL),
  let tiffData = image.tiffRepresentation,
  let bitmap = NSBitmapImageRep(data: tiffData),
  let cgImage = bitmap.cgImage
else {
  fputs("Failed to open image.\n", stderr)
  exit(2)
}

let request = VNRecognizeTextRequest()
request.recognitionLevel = .accurate
request.usesLanguageCorrection = true
request.recognitionLanguages = ["zh-Hans", "en-US"]

let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])
do {
  try handler.perform([request])
} catch {
  fputs("OCR failed: \(error.localizedDescription)\n", stderr)
  exit(3)
}

let output = (request.results ?? [])
  .compactMap { observation in
    observation.topCandidates(1).first?.string
  }
  .joined(separator: "\n")
  .trimmingCharacters(in: .whitespacesAndNewlines)

guard !output.isEmpty else {
  fputs("No OCR text.\n", stderr)
  exit(4)
}

print(output)
