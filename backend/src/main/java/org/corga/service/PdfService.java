package org.corga.service;

import java.io.ByteArrayOutputStream;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;

import org.corga.config.CorgaProperties;
import org.corga.model.Models.Person;
import org.springframework.stereotype.Service;

import com.lowagie.text.Document;
import com.lowagie.text.DocumentException;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.Rectangle;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;

/** Generates the registration invoice and the badge sheets (replaces the Apache FOP templates). */
@Service
public class PdfService {

    private static final int BADGES_PER_PAGE = 10;

    private final CorgaProperties props;

    public PdfService(CorgaProperties props) {
        this.props = props;
    }

    public byte[] invoice(Person p, int invoiceNo, boolean student) {
        var c = props.conference();
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            Document doc = new Document(PageSize.A4, 60, 60, 60, 60);
            PdfWriter.getInstance(doc, out);
            doc.open();
            Font normal = FontFactory.getFont(FontFactory.HELVETICA, 10);
            Font bold = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10);
            Font title = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 13);

            doc.add(new Paragraph(c.organizingInstitution(), FontFactory.getFont(FontFactory.HELVETICA, 8)));
            doc.add(new Paragraph(" "));
            for (String line : new String[] {fullName(p), p.organization(), p.department(), p.streetPO(),
                    (p.zipCode() + " " + p.city()).trim(), p.country()}) {
                if (line != null && !line.isBlank()) {
                    doc.add(new Paragraph(line, bold));
                }
            }
            Paragraph date = new Paragraph(LocalDate.now().format(DateTimeFormatter.ofPattern("MMMM d, yyyy")),
                    normal);
            date.setAlignment(Element.ALIGN_RIGHT);
            doc.add(date);
            doc.add(new Paragraph(" "));
            Paragraph head = new Paragraph("Registration Fee, INVOICE No. corga/" + invoiceNo, title);
            head.setAlignment(Element.ALIGN_CENTER);
            doc.add(head);
            doc.add(new Paragraph(" "));
            Paragraph body = new Paragraph("Referring to your registration to the " + c.name() + ", taking place at "
                    + c.place() + ", on " + c.time() + ", which you submitted today, we kindly ask you to transfer"
                    + " the amount of", normal);
            body.setAlignment(Element.ALIGN_JUSTIFIED);
            doc.add(body);
            doc.add(new Paragraph(" "));
            Paragraph fee = new Paragraph(student ? c.registrationFeeStudent() : c.registrationFee(), title);
            fee.setAlignment(Element.ALIGN_CENTER);
            doc.add(fee);
            doc.add(new Paragraph(" "));
            doc.add(new Paragraph("As reason for transfer, it is important that you state:", normal));
            doc.add(new Paragraph(c.name() + ", Invoice No. " + invoiceNo, bold));
            doc.add(new Paragraph(" "));
            doc.add(new Paragraph("Looking forward to seeing you,\nThe Conference Organizers", normal));
            doc.close();
            return out.toByteArray();
        } catch (DocumentException e) {
            throw new IllegalStateException("PDF generation failed", e);
        }
    }

    /** Badges, ten per A4 page (two columns, five rows). */
    public byte[] badges(List<Person> people) {
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            Document doc = new Document(PageSize.A4, 30, 30, 30, 30);
            PdfWriter.getInstance(doc, out);
            doc.open();
            Font name = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 20);
            Font small = FontFactory.getFont(FontFactory.HELVETICA, 12);
            Font conf = FontFactory.getFont(FontFactory.HELVETICA_OBLIQUE, 9);
            for (int start = 0; start < Math.max(people.size(), 1); start += BADGES_PER_PAGE) {
                if (start > 0) {
                    doc.newPage();
                }
                PdfPTable table = new PdfPTable(2);
                table.setWidthPercentage(100);
                for (int i = start; i < start + BADGES_PER_PAGE; i++) {
                    PdfPCell cell = new PdfPCell();
                    cell.setFixedHeight(148);
                    cell.setPadding(10);
                    cell.setBorder(Rectangle.BOX);
                    if (i < people.size()) {
                        Person p = people.get(i);
                        cell.addElement(new Paragraph(props.conference().name(), conf));
                        Paragraph n = new Paragraph(fullName(p), name);
                        n.setSpacingBefore(18);
                        cell.addElement(n);
                        cell.addElement(new Phrase(nz(p.organization()), small));
                        cell.addElement(new Paragraph(nz(p.country()), small));
                    }
                    table.addCell(cell);
                }
                doc.add(table);
            }
            doc.close();
            return out.toByteArray();
        } catch (DocumentException e) {
            throw new IllegalStateException("PDF generation failed", e);
        }
    }

    private static String fullName(Person p) {
        return ((p.personTitle() == null ? "" : p.personTitle() + " ") + p.firstName() + " " + p.lastName()).trim();
    }

    private static String nz(String s) {
        return s == null ? "" : s;
    }
}
