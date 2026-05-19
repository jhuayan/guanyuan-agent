import Foundation
import PDFKit

guard CommandLine.arguments.count >= 2 else {
  fputs("Usage: pdfkit-extract.swift <pdf-path>\n", stderr)
  exit(1)
}

let pdfPath = CommandLine.arguments[1]
let url = URL(fileURLWithPath: pdfPath)

guard let document = PDFDocument(url: url) else {
  fputs("Failed to open PDF.\n", stderr)
  exit(2)
}

guard let text = document.string, !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
  fputs("No extractable text.\n", stderr)
  exit(3)
}

print(text)
