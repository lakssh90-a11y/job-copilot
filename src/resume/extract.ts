// Runs in the browser; libraries load only when a file is chosen.
export async function extractText(file: File): Promise<string> {
  if (file.size > 5 * 1024 * 1024) throw new Error('Choose a file under 5 MB.')
  const name = file.name.toLowerCase()
  if (name.endsWith('.txt')) return file.text()
  if (name.endsWith('.docx')) {
    const mammoth = await import('mammoth')
    return (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value
  }
  if (!name.endsWith('.pdf')) throw new Error('Use a PDF, DOCX or TXT file.')
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise
  let text = ''
  for (let i = 1; i <= doc.numPages; i++) {
    const { items } = await (await doc.getPage(i)).getTextContent()
    for (const item of items) if ('str' in item) text += item.str + (item.hasEOL ? '\n' : ' ')
  }
  if (!text.trim()) throw new Error('No text found. This looks like a scanned PDF, so paste the text instead.')
  return text
}
