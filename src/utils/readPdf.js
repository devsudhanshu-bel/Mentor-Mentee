import pdfParse from "pdf-parse";

// pdf-parse misreads small files held in Node's shared Buffer memory
// ("bad XRef entry"), so it gets a copy of its own.
export const readPdf = (buffer, options) => pdfParse(new Uint8Array(buffer), options);
