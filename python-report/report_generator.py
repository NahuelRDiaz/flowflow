#!/usr/bin/env python3
"""
report_generator.py
====================
Genera un reporte PDF (interno de AIONEX, o para cliente) a partir de los
datos ya calculados de un proceso — pensado para ser invocado desde la
app de Electron, congelado como binario standalone con PyInstaller.

Uso:
    report_generator <input.json> <output.pdf>

Salida: escribe el PDF en output.pdf y termina con código 0.
Si algo falla, imprime el error a stderr y termina con código 1.
"""

import json
import sys
from datetime import datetime

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import inch
from reportlab.lib.colors import HexColor
from reportlab.pdfgen import canvas
from reportlab.pdfgen.canvas import Canvas

# ------------------------------------------------------------------
# Paleta — misma identidad que el resto de los entregables de AIONEX
# ------------------------------------------------------------------
BG = HexColor("#0A0E13")
SURFACE = HexColor("#12181F")
BORDER = HexColor("#232E38")
ACCENT = HexColor("#00E5D8")
AMBER = HexColor("#F2C94C")
TEXT_PRIMARY = HexColor("#EAF2F4")
TEXT_MUTED = HexColor("#7E8E97")

PAGE_W, PAGE_H = A4
MARGIN = 46
CONTENT_W = PAGE_W - MARGIN * 2
FOOTER_Y = 30

FONT = "Helvetica"
FONT_BOLD = "Helvetica-Bold"


MESES_ES = {
    1: "enero", 2: "febrero", 3: "marzo", 4: "abril", 5: "mayo", 6: "junio",
    7: "julio", 8: "agosto", 9: "septiembre", 10: "octubre", 11: "noviembre", 12: "diciembre",
}


def fecha_es(dt):
    """Formatea una fecha en español sin depender del locale del sistema
    (el binario congelado con PyInstaller puede correr en máquinas sin
    locale es_AR/es_ES instalado)."""
    return f"{dt.day} de {MESES_ES[dt.month]} de {dt.year}"


def tier_color(tier):
    return {"Alta": ACCENT, "Media": AMBER}.get(tier, TEXT_MUTED)


class ReportContext:
    """Lleva el estado de página actual entre funciones de dibujo."""
    def __init__(self, canvas_obj, process_name, confidential):
        self.c = canvas_obj
        self.page = 1
        self.process_name = process_name
        self.confidential = confidential


def bg_fill(ctx):
    ctx.c.setFillColor(BG)
    ctx.c.rect(0, 0, PAGE_W, PAGE_H, fill=1, stroke=0)


def brand_mark(c, cx, cy, scale=1.0):
    s = scale
    top = (cx, cy + 18 * s)
    bl = (cx - 15 * s, cy - 13 * s)
    br = (cx + 15 * s, cy - 13 * s)
    center = (cx, cy)

    c.setStrokeColor(ACCENT)
    c.setLineWidth(1 * s)
    c.line(top[0], top[1], center[0], center[1])
    c.line(bl[0], bl[1], center[0], center[1])
    c.line(br[0], br[1], center[0], center[1])

    c.setFillColor(ACCENT)
    c.circle(top[0], top[1], 4 * s, fill=1, stroke=0)
    c.circle(center[0], center[1], 4 * s, fill=1, stroke=0)
    c.setFillColor(HexColor("#009691"))
    c.circle(bl[0], bl[1], 3.4 * s, fill=1, stroke=0)
    c.circle(br[0], br[1], 3.4 * s, fill=1, stroke=0)


def footer(ctx):
    c = ctx.c
    c.setFont(FONT, 8.5)
    c.setFillColor(TEXT_MUTED)
    c.drawString(MARGIN, FOOTER_Y, "AIONEX  ·  Arquitectura de Sistemas Inteligentes")
    if ctx.confidential:
        c.drawCentredString(PAGE_W / 2, FOOTER_Y, "Confidencial")
    c.drawRightString(PAGE_W - MARGIN, FOOTER_Y, str(ctx.page))


def rounded_card(c, x, y, w, h, r=8, fill=SURFACE, stroke=BORDER):
    c.setFillColor(fill)
    c.setStrokeColor(stroke)
    c.setLineWidth(0.75)
    c.roundRect(x, y, w, h, r, fill=1, stroke=1)


def wrap_text(c, text, font, size, max_width):
    c.setFont(font, size)
    words = text.split()
    lines, current = [], ""
    for w in words:
        trial = (current + " " + w).strip()
        if c.stringWidth(trial, font, size) <= max_width:
            current = trial
        else:
            if current:
                lines.append(current)
            current = w
    if current:
        lines.append(current)
    return lines


def draw_page_header(ctx):
    c = ctx.c
    brand_mark(c, MARGIN + 10, PAGE_H - 40, 0.85)
    c.setFont(FONT_BOLD, 9)
    c.setFillColor(ACCENT)
    c.drawString(MARGIN + 28, PAGE_H - 37, "AIONEX")
    c.setFont(FONT, 9)
    c.setFillColor(TEXT_MUTED)
    c.drawRightString(PAGE_W - MARGIN, PAGE_H - 37, ctx.process_name)
    c.setStrokeColor(BORDER)
    c.setLineWidth(0.6)
    c.line(MARGIN, PAGE_H - 52, PAGE_W - MARGIN, PAGE_H - 52)
    return PAGE_H - 85


def ensure_space(ctx, y, needed):
    if y - needed < 70:
        footer(ctx)
        ctx.c.showPage()
        ctx.page += 1
        bg_fill(ctx)
        return draw_page_header(ctx)
    return y


def new_page_with_header(ctx):
    ctx.c.showPage()
    ctx.page += 1
    bg_fill(ctx)
    return draw_page_header(ctx)


# ------------------------------------------------------------------
# Construcción del reporte
# ------------------------------------------------------------------
def build_report(data, output_path):
    variant = data.get("variant", "client")
    is_internal = variant == "internal"
    process_name = data.get("process_name") or "Proceso"
    client_name = data.get("client_name") or "Cliente"
    kpis = data.get("kpis", {})
    steps = data.get("steps", [])

    steps_sorted = sorted(steps, key=lambda s: s.get("score", 0), reverse=True)
    top_recs = [s for s in steps_sorted if s.get("tier") == "Alta"][:5]

    c = canvas.Canvas(output_path, pagesize=A4)
    ctx = ReportContext(c, process_name, confidential=not is_internal)

    # ---------- Portada ----------
    bg_fill(ctx)
    cx = PAGE_W / 2
    brand_mark(c, cx, PAGE_H - 260, 1.8)

    c.setFont(FONT_BOLD, 11)
    c.setFillColor(ACCENT)
    c.drawCentredString(cx, PAGE_H - 300, "A I O N E X")

    c.setFont(FONT_BOLD, 24)
    c.setFillColor(TEXT_PRIMARY)
    title = "Reporte interno de proceso" if is_internal else "Diagnóstico de optimización de proceso"
    c.drawCentredString(cx, PAGE_H - 335, title)

    c.setFont(FONT, 13)
    c.setFillColor(TEXT_MUTED)
    c.drawCentredString(cx, PAGE_H - 358, process_name)

    c.setStrokeColor(BORDER)
    c.setLineWidth(1)
    c.line(cx - 90, PAGE_H - 378, cx + 90, PAGE_H - 378)
    c.setFillColor(ACCENT)
    c.circle(cx, PAGE_H - 378, 2.2, fill=1, stroke=0)

    c.setFont(FONT, 11)
    c.setFillColor(TEXT_MUTED)
    subtitle = f"Cliente: {client_name}  ·  Uso interno del equipo" if is_internal else f"Preparado para: {client_name}"
    c.drawCentredString(cx, PAGE_H - 400, subtitle)

    c.setFont(FONT, 9.5)
    fecha = fecha_es(datetime.now())
    c.drawCentredString(cx, PAGE_H - 418, fecha)

    footer(ctx)

    # ---------- Página de contenido ----------
    y = new_page_with_header(ctx)

    c.setFont(FONT_BOLD, 10)
    c.setFillColor(ACCENT)
    c.drawString(MARGIN, y, "RESUMEN" if is_internal else "RESUMEN EJECUTIVO")
    y -= 22

    if is_internal:
        summary = (
            f"El proceso \"{process_name}\" tiene {len(steps)} pasos relevados, con un total de "
            f"{kpis.get('totalMonthlyHours', 0):.0f} horas/mes y un costo operativo de "
            f"${kpis.get('totalMonthlyCost', 0):,.0f}/mes. Se identificaron {kpis.get('highPriorityStepCount', 0)} "
            f"pasos de alta prioridad. Costo estimado de construir las automatizaciones: "
            f"${kpis.get('totalBuildCost', 0):,.0f}. Beneficio neto proyectado a 12 meses: "
            f"${kpis.get('netAnnualBenefit', 0):,.0f}."
        )
    else:
        n_high = kpis.get('highPriorityStepCount', 0)
        plural = "paso de alta prioridad" if n_high == 1 else "pasos de alta prioridad"
        summary = (
            f"El proceso \"{process_name}\" consume actualmente {kpis.get('totalMonthlyHours', 0):.0f} horas de "
            f"trabajo por mes, con un costo operativo de ${kpis.get('totalMonthlyCost', 0):,.0f}/mes. "
            f"Identificamos {n_high} {plural} para automatización, que en conjunto podrían generar un ahorro "
            f"proyectado de ${kpis.get('totalAnnualSavings', 0):,.0f} en el primer año."
        )

    c.setFont(FONT, 11)
    c.setFillColor(TEXT_PRIMARY)
    summary_lines = wrap_text(c, summary, FONT, 11, CONTENT_W)
    for line in summary_lines:
        c.drawString(MARGIN, y, line)
        y -= 15
    y -= 15

    # ---------- KPIs ----------
    kpi_items = [
        ("Horas / mes", f"{kpis.get('totalMonthlyHours', 0):.0f} h"),
        ("Costo operativo / mes", f"${kpis.get('totalMonthlyCost', 0):,.0f}"),
        ("Ahorro proyectado / año", f"${kpis.get('totalAnnualSavings', 0):,.0f}"),
        ("Beneficio neto año 1" if is_internal else "Beneficio neto proyectado",
         f"${kpis.get('netAnnualBenefit', 0):,.0f}"),
    ]
    kpi_w = (CONTENT_W - 3 * 12) / 4
    for i, (label, value) in enumerate(kpi_items):
        kx = MARGIN + i * (kpi_w + 12)
        rounded_card(c, kx, y - 58, kpi_w, 58)
        c.setFont(FONT_BOLD, 8)
        c.setFillColor(TEXT_MUTED)
        c.drawString(kx + 10, y - 20, label.upper())
        c.setFont(FONT_BOLD, 15)
        c.setFillColor(ACCENT)
        c.drawString(kx + 10, y - 42, value)
    y -= 58 + 28

    # ---------- Tabla de pasos ----------
    y = ensure_space(ctx, y, 60)
    c.setFont(FONT_BOLD, 10)
    c.setFillColor(ACCENT)
    c.drawString(MARGIN, y, "DETALLE POR PASO")
    y -= 18

    if is_internal:
        cols = [
            ("Paso", 128), ("Área", 60), ("Hrs/mes", 44), ("Costo/mes", 54),
            ("Prioridad", 46), ("Score", 32), ("Esfuerzo", 40), ("Build", 52), ("Payback", 42),
        ]
    else:
        cols = [
            ("Paso", 168), ("Área", 78), ("Hrs/mes", 54), ("Costo/mes", 64),
            ("Prioridad", 58), ("Ahorro/año", 68),
        ]

    def draw_table_header():
        nonlocal y
        c.setFont(FONT_BOLD, 7.6)
        c.setFillColor(TEXT_MUTED)
        cx_ = MARGIN
        for label, w in cols:
            c.drawString(cx_, y, label.upper())
            cx_ += w
        y -= 8
        c.setStrokeColor(BORDER)
        c.setLineWidth(0.6)
        c.line(MARGIN, y, PAGE_W - MARGIN, y)
        y -= 14

    draw_table_header()

    for s in steps_sorted:
        prev_y = y
        y = ensure_space(ctx, y, 18)
        if y != prev_y:
            draw_table_header()

        cx_ = MARGIN
        for label, w in cols:
            key = label
            c.setFont(FONT, 8.4)
            c.setFillColor(TEXT_PRIMARY)
            if key == "Paso":
                val = s.get("name", "")
            elif key == "Área":
                val = s.get("department", "")
            elif key == "Hrs/mes":
                val = f"{s.get('monthlyHours', 0):.1f}h"
            elif key == "Costo/mes":
                val = f"${s.get('monthlyCost', 0):,.0f}"
            elif key == "Prioridad":
                c.setFillColor(tier_color(s.get("tier")))
                val = s.get("tier", "")
            elif key == "Score":
                val = f"{s.get('score', 0):.0f}"
            elif key == "Ahorro/año":
                c.setFillColor(ACCENT)
                val = f"${s.get('annualSavings', 0):,.0f}"
            elif key == "Esfuerzo":
                val = f"{s.get('automation_effort', '')}/5"
            elif key == "Build":
                val = f"${s.get('buildCost', 0):,.0f}"
            elif key == "Payback":
                payback = s.get("payback")
                val = f"{payback}m" if payback is not None else "N/A"
            else:
                val = ""

            line = wrap_text(c, str(val), FONT, 8.4, w - 4)
            c.drawString(cx_, y, line[0] if line else "")
            cx_ += w
        y -= 15

    y -= 15

    # ---------- Recomendaciones ----------
    if top_recs:
        y = ensure_space(ctx, y, 80)
        c.setFont(FONT_BOLD, 10)
        c.setFillColor(ACCENT)
        c.drawString(MARGIN, y, "TOP RECOMENDACIONES")
        y -= 20

        for i, s in enumerate(top_recs, 1):
            if is_internal:
                block_text = (
                    f"Score {s.get('score', 0):.0f}/100 · Esfuerzo {s.get('automation_effort', '')}/5 · "
                    f"Payback {s.get('payback') if s.get('payback') is not None else 'N/A'} meses · "
                    f"Costo de build ${s.get('buildCost', 0):,.0f}"
                )
            else:
                block_text = (
                    f"Libera {s.get('monthlyHours', 0):.1f} h/mes, con un ahorro proyectado de "
                    f"${s.get('annualSavings', 0):,.0f}/año."
                )
            lines = wrap_text(c, block_text, FONT, 9, CONTENT_W - 50)
            block_h = 22 + len(lines) * 12 + 10

            y = ensure_space(ctx, y, block_h)
            rounded_card(c, MARGIN, y - block_h, CONTENT_W, block_h)

            c.setFont(FONT_BOLD, 13)
            c.setFillColor(ACCENT)
            c.drawString(MARGIN + 12, y - 22, f"{i:02d}")

            c.setFont(FONT_BOLD, 10.5)
            c.setFillColor(TEXT_PRIMARY)
            name_lines = wrap_text(c, s.get("name", ""), FONT_BOLD, 10.5, CONTENT_W - 60)
            c.drawString(MARGIN + 42, y - 18, name_lines[0] if name_lines else "")

            c.setFont(FONT, 9)
            c.setFillColor(TEXT_MUTED)
            ly = y - 32
            for line in lines:
                c.drawString(MARGIN + 42, ly, line)
                ly -= 12

            y -= block_h + 10

    footer(ctx)
    c.save()


def main():
    if len(sys.argv) != 3:
        print("Uso: report_generator <input.json> <output.pdf>", file=sys.stderr)
        sys.exit(1)

    input_path, output_path = sys.argv[1], sys.argv[2]

    try:
        with open(input_path, "r", encoding="utf-8") as f:
            data = json.load(f)
    except Exception as e:
        print(f"Error leyendo el JSON de entrada: {e}", file=sys.stderr)
        sys.exit(1)

    try:
        build_report(data, output_path)
    except Exception as e:
        print(f"Error generando el PDF: {e}", file=sys.stderr)
        sys.exit(1)

    print(output_path)
    sys.exit(0)


if __name__ == "__main__":
    main()
