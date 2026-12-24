from datetime import date, timedelta
from io import BytesIO
from xml.sax.saxutils import escape
from openpyxl import Workbook
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import SimpleDocTemplate, Paragraph, Table, TableStyle, Spacer


def inventory_report(db):
    today = date.today()
    cutoff = (today-timedelta(days=90)).isoformat()
    rows = db.execute("""SELECT m.id, m.name, m.category,
        COALESCE(SUM(b.quantity),0) AS quantity,
        COALESCE(SUM(b.quantity*b.unit_cost),0) AS value,
        (SELECT MAX(v.occurred) FROM movements v JOIN batches x ON x.id=v.batch_id
          WHERE x.medicine_id=m.id AND v.kind='out') AS last_issue
        FROM medicines m LEFT JOIN batches b ON b.medicine_id=m.id
        GROUP BY m.id ORDER BY value DESC, m.name""").fetchall()
    total = sum(r["value"] for r in rows)
    cumulative = 0
    items = []
    for r in rows:
        share = r["value"]/total if total else 0
        abc = "—" if not total or not r["value"] else "A" if cumulative < .8 else "B" if cumulative < .95 else "C"
        cumulative += share
        items.append({**dict(r), "value": round(r["value"], 2), "value_share": round(share*100, 1),
                      "abc": abc, "slow_moving": r["quantity"] > 0 and (not r["last_issue"] or r["last_issue"] < cutoff)})
    return {"date": today.isoformat(), "total_value": round(total, 2), "items": items}


HEADERS = ["Medicine", "Category", "Units", "Value (INR)", "Value share %", "ABC", "Last issue", "Slow moving"]


def report_rows(report):
    return [[r["name"], r["category"], r["quantity"], r["value"], r["value_share"], r["abc"],
             r["last_issue"] or "No record", "Yes" if r["slow_moving"] else "No"] for r in report["items"]]


def excel_report(report):
    book = Workbook()
    sheet = book.active
    sheet.title = "Inventory"
    for row in [HEADERS, *report_rows(report)]:
        sheet.append(row)
        for cell in sheet[sheet.max_row]:
            if isinstance(cell.value, str):
                cell.data_type = "s"
    sheet.freeze_panes = "C2"
    sheet.auto_filter.ref = sheet.dimensions
    for col, width in zip("ABCDEFGH", [27, 22, 12, 18, 16, 9, 16, 16]):
        sheet.column_dimensions[col].width = width
    output = BytesIO()
    book.save(output)
    return output.getvalue()


def pdf_report(report):
    output = BytesIO()
    doc = SimpleDocTemplate(output, pagesize=A4, rightMargin=32, leftMargin=32, topMargin=35, bottomMargin=35)
    styles = getSampleStyleSheet()
    story = [Paragraph("MÉDISAVOIR Inventory Report", styles["Title"]),
             Paragraph(f"Date: {report['date']} | Stock value: INR {report['total_value']:,.2f}", styles["Normal"]),
             Spacer(1, 18)]
    data = [["Medicine", "Units", "Value (INR)", "ABC", "Last issue"]]
    for r in report["items"]:
        data.append([Paragraph(escape(r["name"]), styles["BodyText"]), str(r["quantity"]),
                     f"{r['value']:,.2f}", r["abc"], r["last_issue"] or "No record"])
    table = Table(data, colWidths=[175, 48, 100, 40, 90], repeatRows=1, hAlign="LEFT")
    table.setStyle(TableStyle([
        ("BACKGROUND", (0,0), (-1,0), colors.HexColor("#102A43")),
        ("TEXTCOLOR", (0,0), (-1,0), colors.white),
        ("ROWBACKGROUNDS", (0,1), (-1,-1), [colors.white, colors.HexColor("#F0F7F6")]),
        ("VALIGN", (0,0), (-1,-1), "MIDDLE"),
        ("BOTTOMPADDING", (0,0), (-1,-1), 7),
    ]))
    story.append(table)
    doc.build(story)
    return output.getvalue()
