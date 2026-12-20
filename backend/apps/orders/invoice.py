"""
G?n?ration de facture PDF avec reportlab.
"""
import io
from decimal import Decimal
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak,
)


def generate_invoice_pdf(order):
    """Retourne un BytesIO contenant la facture PDF."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=A4,
        leftMargin=2 * cm, rightMargin=2 * cm,
        topMargin=2 * cm, bottomMargin=2 * cm,
    )
    styles = getSampleStyleSheet()
    h1 = ParagraphStyle("h1", parent=styles["Heading1"], fontSize=20, spaceAfter=20)
    h2 = ParagraphStyle("h2", parent=styles["Heading2"], fontSize=14, spaceAfter=10)

    story = []
    story.append(Paragraph("MODEST WEAR", h1))
    story.append(Paragraph("Facture", h2))
    story.append(Spacer(1, 0.3 * cm))
    story.append(Paragraph(
        f"<b>N? de commande :</b> {order.number}<br/>"
        f"<b>Date :</b> {order.created_at.strftime('%d/%m/%Y')}<br/>"
        f"<b>Client :</b> {order.user.email}<br/>",
        styles["Normal"],
    ))
    story.append(Spacer(1, 0.3 * cm))

    # Adresse de livraison
    addr = order.shipping_address_snapshot or {}
    story.append(Paragraph("<b>Adresse de livraison</b>", styles["Heading3"]))
    story.append(Paragraph(
        f"{addr.get('full_name', '')}<br/>"
        f"{addr.get('line1', '')} {addr.get('line2', '')}<br/>"
        f"{addr.get('postal_code', '')} {addr.get('city', '')}<br/>"
        f"{addr.get('country', '')}<br/>"
        f"T?l : {addr.get('phone', '')}",
        styles["Normal"],
    ))
    story.append(Spacer(1, 0.5 * cm))

    # Lignes
    header = ["Produit", "Variante", "Qt?", "P.U.", "Total"]
    rows = [header]
    for it in order.items.all():
        rows.append([
            it.product_name,
            it.variant_label,
            str(it.quantity),
            f"{it.unit_price} ?",
            f"{it.line_total} ?",
        ])

    table = Table(rows, colWidths=[6 * cm, 4 * cm, 1.5 * cm, 2.5 * cm, 2.5 * cm])
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1A1A1A")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.whitesmoke),
        ("ALIGN", (0, 0), (-1, -1), "LEFT"),
        ("ALIGN", (2, 1), (-1, -1), "RIGHT"),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
    ]))
    story.append(table)
    story.append(Spacer(1, 0.5 * cm))

    # Totaux
    totals = [
        ["Sous-total", f"{order.subtotal} ?"],
        ["Remise", f"-{order.discount_total} ?"],
        ["Livraison", f"{order.shipping_cost} ?"],
        ["TOTAL", f"{order.total} ?"],
    ]
    t2 = Table(totals, colWidths=[6 * cm, 3 * cm], hAlign="RIGHT")
    t2.setStyle(TableStyle([
        ("ALIGN", (0, 0), (-1, -1), "RIGHT"),
        ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 11),
        ("LINEABOVE", (0, -1), (-1, -1), 1, colors.black),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
    ]))
    story.append(t2)
    story.append(Spacer(1, 1 * cm))
    story.append(Paragraph(
        "Merci pour votre commande !<br/>"
        "Modest Wear ? contact@modestwear.test",
        styles["Normal"],
    ))

    doc.build(story)
    buf.seek(0)
    return buf
