const columns = ['Batch', 'Date', 'Waste collected (kg)', 'Fertilizer output (kg)']
export const wasteReportRows = logs => logs.map(log => [log.batchId || '', log.createdAt || '', log.weightKg ?? '', log.fertilizerProducedKg ?? ''])
export const wasteReportCsv = logs => '\uFEFF' + [columns, ...wasteReportRows(logs)].map(row => row.map(value => {
  let text = String(value)
  if (/^\s*[=+@-]/.test(text)) text = "'" + text
  return '"' + text.replaceAll('"', '""') + '"'
}).join(',')).join('\r\n')
// A self-contained, paginated PDF using the standard built-in Courier font.
export const wasteReportPdf = logs => {
  const clean = text => String(text).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '?')
  const escape = text => clean(text).replace(/[\\()]/g, '\\$&')
  const lines = ['PoulTrack - Fertilizer Report', 'Generated: ' + new Date().toISOString(), '', 'Batch                    Date        Waste (kg)    Fertilizer (kg)', '-'.repeat(75)]
  const wrap = (text, size) => clean(text).match(new RegExp('.{1,' + size + '}', 'g')) || ['']
  for (const [batch, date, weight, output] of wasteReportRows(logs)) {
    const names = wrap(batch || 'Not assigned', 24)
    names.forEach((name, index) => lines.push(name.padEnd(25) + (index ? '' : String(date).slice(0, 10).padEnd(12) + String(weight).padEnd(14) + (output === '' ? 'Not recorded' : String(output)))))
  }
  lines.push('', 'Total fertilizer output: ' + logs.reduce((sum, log) => sum + (Number(log.fertilizerProducedKg) || 0), 0).toFixed(2) + ' kg')
  return textReportPdf(lines)
}

export const textReportPdf = lines => {
  const escape = text => String(text).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '?').replace(/[\\()]/g, '\\$&')
  const pages = []; for (let i=0; i<lines.length; i+=45) pages.push(lines.slice(i, i+45))
  const objects = ['', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>']
  const pageIds=[]
  pages.forEach((page, index) => {
    const pageId=objects.length+1, contentId=pageId+1; pageIds.push(pageId)
    const text = [...page, '', `Page ${index+1} of ${pages.length}`]
    const stream = 'BT /F1 10 Tf 40 800 Td 16 TL\n' + text.map((line, i) => (i ? 'T* ' : '') + '(' + escape(line) + ') Tj').join('\n') + '\nET'
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`)
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`)
  })
  objects[0]='<< /Type /Catalog /Pages 2 0 R >>';objects[1]=`<< /Type /Pages /Kids [${pageIds.map(id=>id+' 0 R').join(' ')}] /Count ${pages.length} >>`
  let pdf='%PDF-1.4\n';const offsets=[0]
  objects.forEach((object,index)=>{offsets.push(pdf.length);pdf+=`${index+1} 0 obj\n${object}\nendobj\n`})
  const xref=pdf.length
  pdf+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return pdf
}
