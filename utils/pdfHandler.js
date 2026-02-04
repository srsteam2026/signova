const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
const fs = require('fs').promises;
const path = require('path');

async function signPDF(inputPath, outputPath, signaturePath) {
    try {
        const existingPdfBytes = await fs.readFile(inputPath);
        const pdfDoc = await PDFDocument.load(existingPdfBytes);

        // Embed the signature image
        let signatureImageBytes;
        try {
            signatureImageBytes = await fs.readFile(signaturePath);
        } catch (e) {
            console.error("Signature file not found, using placeholder if exists or erroring out.");
            throw new Error(`Signature file missing at ${signaturePath}`);
        }

        const signatureImage = await pdfDoc.embedPng(signatureImageBytes);
        const pngDims = signatureImage.scale(0.5); // Scale down

        const pages = pdfDoc.getPages();
        const firstPage = pages[0];
        const { width, height } = firstPage.getSize();

        // Draw signature at bottom right/left depending on need. 
        // Placing it consistently at bottom right for now.
        firstPage.drawImage(signatureImage, {
            x: width - pngDims.width - 50,
            y: 50,
            width: pngDims.width,
            height: pngDims.height,
        });

        const pdfBytes = await pdfDoc.save();
        await fs.writeFile(outputPath, pdfBytes);
        return true;
    } catch (error) {
        console.error('Error signing PDF:', error);
        throw error;
    }
}

module.exports = { signPDF };
