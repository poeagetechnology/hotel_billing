import type { jsPDF as JsPDF } from 'jspdf';
import { HOTEL_INFO } from './constants';
import {
  getInvoiceAmountPaid,
  getInvoiceBalanceDue,
  getInvoiceDiscountTotal,
  getInvoicePaymentStatus,
  getInvoiceTaxableAmount,
  getOrderTypeLabel,
  getPaymentMethodLabel,
} from './reporting';
import type { Invoice } from './types';

function formatCurrency(amount: number) {
  return `Rs. ${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function drawRightAligned(doc: JsPDF, label: string, amount: string, y: number) {
  doc.setFont('helvetica', 'normal');
  doc.text(label, 140, y);
  doc.setFont('helvetica', 'bold');
  doc.text(amount, 195, y, { align: 'right' });
}

async function createInvoicePdf(invoice: Invoice) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF();
  const pageHeight = doc.internal.pageSize.height;
  let y = 18;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(HOTEL_INFO.name, 14, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(HOTEL_INFO.tagline, 14, y + 7);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Invoice', 195, y, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(invoice.invoiceNumber, 195, y + 7, { align: 'right' });
  doc.text(new Date(invoice.date).toLocaleString(), 195, y + 14, { align: 'right' });

  y += 28;
  doc.setDrawColor(226, 232, 240);
  doc.line(14, y, 195, y);

  y += 10;
  doc.setFont('helvetica', 'bold');
  doc.text('Customer', 14, y);
  doc.setFont('helvetica', 'normal');
  doc.text(invoice.customer.name, 14, y + 7);
  doc.text(`Phone: ${invoice.customer.phone}`, 14, y + 14);
  if (invoice.customer.email) {
    doc.text(`Email: ${invoice.customer.email}`, 14, y + 21);
  }

  doc.setFont('helvetica', 'bold');
  doc.text('Order', 110, y);
  doc.setFont('helvetica', 'normal');
  doc.text(`Type: ${getOrderTypeLabel(invoice.orderType)}`, 110, y + 7);
  if (invoice.tableNumber) {
    doc.text(`Table/Token: ${invoice.tableNumber}`, 110, y + 14);
  }
  if (invoice.cashierName) {
    doc.text(`Cashier: ${invoice.cashierName}`, 110, y + 21);
  }

  y += 40;
  doc.setFillColor(15, 23, 42);
  doc.rect(14, y, 181, 9, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('#', 18, y + 6);
  doc.text('Item', 28, y + 6);
  doc.text('Qty', 112, y + 6, { align: 'right' });
  doc.text('Rate', 136, y + 6, { align: 'right' });
  doc.text('Disc', 158, y + 6, { align: 'right' });
  doc.text('Total', 190, y + 6, { align: 'right' });
  doc.setTextColor(0, 0, 0);

  y += 15;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  invoice.items.forEach((item, index) => {
    if (y > pageHeight - 45) {
      doc.addPage();
      y = 18;
    }

    const itemNameLines = doc.splitTextToSize(item.name, 70);
    const rowHeight = Math.max(8, itemNameLines.length * 5);

    doc.text(String(index + 1), 18, y);
    doc.text(itemNameLines, 28, y);
    doc.text(String(item.quantity), 112, y, { align: 'right' });
    doc.text(formatCurrency(item.price), 136, y, { align: 'right' });
    doc.text(`${item.discount}%`, 158, y, { align: 'right' });
    doc.text(formatCurrency(item.total), 190, y, { align: 'right' });

    y += rowHeight;
    doc.setDrawColor(241, 245, 249);
    doc.line(14, y, 195, y);
    y += 5;
  });

  if (y > pageHeight - 45) {
    doc.addPage();
    y = 18;
  }

  y += 4;
  drawRightAligned(doc, 'Subtotal', formatCurrency(invoice.subtotal), y);
  y += 8;
  const discountTotal = getInvoiceDiscountTotal(invoice);
  if (discountTotal > 0) {
    drawRightAligned(doc, 'Discounts', `- ${formatCurrency(discountTotal)}`, y);
    y += 8;
  }
  drawRightAligned(doc, 'Taxable Amount', formatCurrency(getInvoiceTaxableAmount(invoice)), y);
  y += 8;
  drawRightAligned(doc, 'GST', formatCurrency(invoice.tax), y);
  y += 9;
  if (invoice.roundOff) {
    drawRightAligned(doc, 'Round Off', formatCurrency(invoice.roundOff), y);
    y += 8;
  }
  doc.setDrawColor(226, 232, 240);
  doc.line(140, y - 5, 195, y - 5);
  doc.setFontSize(12);
  drawRightAligned(doc, 'Grand Total', formatCurrency(invoice.grandTotal), y);
  y += 9;
  doc.setFontSize(10);
  drawRightAligned(doc, `Paid (${getPaymentMethodLabel(invoice.paymentMethod)})`, formatCurrency(getInvoiceAmountPaid(invoice)), y);
  y += 8;
  drawRightAligned(doc, `Balance (${getInvoicePaymentStatus(invoice)})`, formatCurrency(getInvoiceBalanceDue(invoice)), y);

  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(invoice.notes ? `Note: ${invoice.notes}` : 'Thank you for dining with us.', 14, y);

  return doc;
}

export async function downloadInvoicePdf(invoice: Invoice) {
  const doc = await createInvoicePdf(invoice);
  doc.save(`${invoice.invoiceNumber}.pdf`);
}

export async function openInvoicePdfForPrint(invoice: Invoice, targetWindow?: Window | null) {
  const doc = await createInvoicePdf(invoice);
  const pdfBlob = doc.output('blob');
  const pdfUrl = URL.createObjectURL(pdfBlob);
  const printWindow = targetWindow ?? window.open('', '_blank');

  if (!printWindow) {
    doc.save(`${invoice.invoiceNumber}.pdf`);
    return;
  }

  printWindow.document.open();
  printWindow.document.write(`
    <!doctype html>
    <html>
      <head>
        <title>${invoice.invoiceNumber}</title>
        <style>
          html, body {
            margin: 0;
            width: 100%;
            height: 100%;
            background: #0f172a;
          }

          iframe {
            border: 0;
            width: 100%;
            height: 100%;
          }

          .toolbar {
            position: fixed;
            top: 12px;
            right: 12px;
            z-index: 2;
            display: flex;
            gap: 8px;
          }

          button, a {
            border: 0;
            border-radius: 8px;
            background: #b45309;
            color: white;
            cursor: pointer;
            font: 600 13px Arial, sans-serif;
            padding: 9px 12px;
            text-decoration: none;
          }

          @media print {
            .toolbar {
              display: none;
            }
          }
        </style>
      </head>
      <body>
        <div class="toolbar">
          <button onclick="printInvoice()">Print</button>
          <a href="${pdfUrl}" download="${invoice.invoiceNumber}.pdf">Download PDF</a>
        </div>
        <iframe id="invoicePdf" src="${pdfUrl}"></iframe>
        <script>
          function printInvoice() {
            const frame = document.getElementById('invoicePdf');
            frame.contentWindow.focus();
            frame.contentWindow.print();
          }

          document.getElementById('invoicePdf').addEventListener('load', function () {
            setTimeout(printInvoice, 500);
          });
        </script>
      </body>
    </html>
  `);
  printWindow.document.close();
}
