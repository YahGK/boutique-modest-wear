"""
Génération PDF (reportlab) + persistance des factures.
- facture suborder : pour le vendeur (montre commission et montant net)
- facture global   : pour le client (montre le total payé)
"""
import io
from decimal import Decimal

from django.core.files.base import ContentFile
from django.db import transaction
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak,
)

from .models import Invoice


def _styles():
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(
        name="Small", parent=styles["Normal"], fontSize=8, leading=10,
    ))
    styles.add(ParagraphStyle(
        name="Title2", parent=styles["Title"], fontSize=20, alignment=0,
        textColor=colors.HexColor("#1A1A1A"),
    ))
    styles.add(ParagraphStyle(
        name="Section", parent=styles["Heading2"], fontSize=11,
        textColor=colors.HexColor("#1A1A1A"), spaceBefore=8, spaceAfter=4,
    ))
    return styles


def _currency(v):
    return f"{Decimal(v):.2f} EUR"


def _address_block(snapshot):
    """Formate un shipping_address_snapshot en multi-lignes."""
    if not snapshot:
        return "N/A"
    s = snapshot
    lines = []
    if s.get("first_name") or s.get("last_name"):
        lines.append(f"{s.get('first_name', '')} {s.get('last_name', '')}".strip())
    if s.get("address"):
        lines.append(s["address"])
    if s.get("postal_code") or s.get("city"):
        lines.append(f"{s.get('postal_code', '')} {s.get('city', '')}".strip())
    if s.get("country"):
        lines.append(s["country"])
    if s.get("phone"):
        lines.append(f"Tel: {s['phone']}")
    return "<br/>".join(lines) if lines else "N/A"


def _seller_block(invoice):
    """Bloc vendeur (nom + email + tel)."""
    if not invoice.seller:
        return "Modest Wear<br/>contact@modestwear.example"
    s = invoice.seller
    lines = [
        s.commercial_name,
        f"Resp. : {s.manager_name}",
        s.email,
    ]
    if s.phone:
        lines.append(f"Tel : {s.phone}")
    return "<br/>".join(lines)


def _items_for_invoice(invoice):
    """
    Renvoie la liste des items a afficher :
      - facture suborder : les OrderItem du suborder
      - facture global   : tous les OrderItem de la commande
    """
    if invoice.kind == Invoice.Kind.SUBORDER and invoice.suborder_id:
        return list(invoice.suborder.items.all())
    return list(invoice.order.items.all())


def render_invoice_pdf(invoice) -> bytes:
    """Genere le PDF et retourne les bytes."""
    styles = _styles()
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=A4,
        leftMargin=2 * cm, rightMargin=2 * cm,
        topMargin=2 * cm, bottomMargin=2 * cm,
        title=f"Facture {invoice.number}",
    )

    elems = []
    elems.append(Paragraph("MODEST WEAR", styles["Title2"]))
    elems.append(Paragraph(
        "Marketplace mode pudique multi-vendeurs", styles["Small"],
    ))
    elems.append(Spacer(1, 0.4 * cm))

    # Bloc entete : facture / vendeur / client
    facture_meta = (
        f"<b>Facture :</b> {invoice.number}<br/>"
        f"<b>Type :</b> {invoice.get_kind_display()}<br/>"
        f"<b>Commande :</b> {invoice.order.number}<br/>"
        f"<b>Date :</b> {invoice.created_at.strftime('%d/%m/%Y')}"
    )
    if invoice.suborder_id:
        facture_meta += f"<br/><b>Sous-commande :</b> {invoice.suborder.number}"

    seller_txt = _seller_block(invoice)
    client_txt = _address_block(invoice.order.shipping_address_snapshot)

    meta_table = Table([
        [Paragraph("<b>Emetteur</b>", styles["Small"]),
         Paragraph("<b>Client</b>", styles["Small"]),
         Paragraph("<b>Facture</b>", styles["Small"])],
        [Paragraph(seller_txt, styles["Small"]),
         Paragraph(client_txt, styles["Small"]),
         Paragraph(facture_meta, styles["Small"])],
    ], colWidths=[5 * cm, 5 * cm, 6 * cm])
    meta_table.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F2EFE9")),
        ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#1A1A1A")),
        ("INNERGRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#CCCCCC")),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    elems.append(meta_table)
    elems.append(Spacer(1, 0.6 * cm))

    # Lignes d'articles
    items = _items_for_invoice(invoice)
    header = [
        Paragraph("<b>Article</b>", styles["Small"]),
        Paragraph("<b>Qte</b>", styles["Small"]),
        Paragraph("<b>P.U.</b>", styles["Small"]),
        Paragraph("<b>Total</b>", styles["Small"]),
    ]
    rows = [header]
    for it in items:
        rows.append([
            Paragraph(it.product_name, styles["Small"]),
            Paragraph(str(it.quantity), styles["Small"]),
            Paragraph(_currency(it.unit_price), styles["Small"]),
            Paragraph(_currency(it.line_total), styles["Small"]),
        ])

    items_table = Table(rows, colWidths=[10 * cm, 1.5 * cm, 2 * cm, 2.5 * cm])
    items_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F2EFE9")),
        ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#1A1A1A")),
        ("INNERGRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#CCCCCC")),
        ("ALIGN", (1, 0), (-1, -1), "RIGHT"),
        ("LEFTPADDING", (0, 0), (-1, -1), 6),
        ("RIGHTPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    elems.append(items_table)
    elems.append(Spacer(1, 0.5 * cm))

    # Totaux
    tot_rows = [
        ["Sous-total", _currency(invoice.subtotal)],
    ]
    if invoice.shipping:
        tot_rows.append(["Frais de livraison", _currency(invoice.shipping)])
    tot_rows.append(["<b>Total</b>", f"<b>{_currency(invoice.total)}</b>"])
    if invoice.kind == Invoice.Kind.SUBORDER:
        tot_rows.append(["Commission plateforme", f"- {_currency(invoice.commission)}"])
        tot_rows.append(["<b>Montant net vendeur</b>", f"<b>{_currency(invoice.seller_amount)}</b>"])

    tot_table = Table(
        [[Paragraph(str(k), styles["Small"]), Paragraph(str(v), styles["Small"])] for k, v in tot_rows],
        colWidths=[10 * cm, 6 * cm],
    )
    tot_table.setStyle(TableStyle([
        ("ALIGN", (1, 0), (1, -1), "RIGHT"),
        ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#1A1A1A")),
        ("INNERGRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#CCCCCC")),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    elems.append(tot_table)
    elems.append(Spacer(1, 0.8 * cm))

    # Footer
    footer = (
        "Modest Wear - marketplace multi-vendeurs. "
        "Facture generee automatiquement, aucune signature requise. "
        "Pour toute question : contact@modestwear.example"
    )
    elems.append(Paragraph(footer, styles["Small"]))

    doc.build(elems)
    return buf.getvalue()


@transaction.atomic
def generate_invoice_for_suborder(suborder) -> Invoice:
    """Genere (ou renvoie) la facture PDF pour un SubOrder."""
    existing = Invoice.objects.filter(
        kind=Invoice.Kind.SUBORDER, suborder=suborder,
    ).first()
    if existing:
        return existing

    inv = Invoice.objects.create(
        kind=Invoice.Kind.SUBORDER,
        order=suborder.order,
        suborder=suborder,
        seller=suborder.seller,
        subtotal=suborder.subtotal,
        shipping=suborder.shipping_cost,
        total=suborder.total,
        commission=suborder.commission_total,
        seller_amount=suborder.seller_payout_total,
    )
    pdf = render_invoice_pdf(inv)
    inv.pdf_file.save(f"{inv.number}.pdf", ContentFile(pdf), save=True)
    return inv


@transaction.atomic
def generate_invoice_for_order(order) -> Invoice:
    """Genere (ou renvoie) la facture globale PDF pour une Order."""
    existing = Invoice.objects.filter(
        kind=Invoice.Kind.GLOBAL, order=order,
    ).first()
    if existing:
        return existing

    inv = Invoice.objects.create(
        kind=Invoice.Kind.GLOBAL,
        order=order,
        subtotal=order.subtotal,
        shipping=order.shipping_cost,
        total=order.total,
    )
    pdf = render_invoice_pdf(inv)
    inv.pdf_file.save(f"{inv.number}.pdf", ContentFile(pdf), save=True)
    return inv