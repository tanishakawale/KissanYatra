import os
import io
import pypdf
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
from reportlab.platypus import Frame, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ORIGINAL_PDF = os.path.join(BASE_DIR, "FF180_Project_Synopsis_backup_orig.pdf")
OUTPUT_PDF = os.path.join(BASE_DIR, "FF180_Project_Synopsis_new.pdf")

reader = pypdf.PdfReader(ORIGINAL_PDF)
writer = pypdf.PdfWriter()

# ==========================================
# 1. PAGE 2 OVERLAY (Tech Stack Update)
# ==========================================
packet_p2 = io.BytesIO()
can_p2 = canvas.Canvas(packet_p2, pagesize=letter)

# Cover Section 4 on Page 2 (from y=65 to y=213, x=24 to 557)
can_p2.setFillColor(colors.white)
can_p2.rect(24, 65, 533, 148, fill=True, stroke=False)

frame_p2 = Frame(25, 66, 530, 146, leftPadding=2, bottomPadding=2, rightPadding=4, topPadding=2, id='p2_frame')

h2_style = ParagraphStyle(
    'P2H2',
    fontName='Times-Bold',
    fontSize=10.5,
    leading=13.5,
    textColor=colors.black,
    spaceAfter=3
)
b2_style = ParagraphStyle(
    'P2Bullet',
    fontName='Times-Roman',
    fontSize=8.8,
    leading=11.3,
    textColor=colors.black,
    leftIndent=14,
    firstLineIndent=-10,
    spaceAfter=1.5
)

story_p2 = [
    Paragraph('4. How We’re Building It (Tech Stack):', h2_style),
    Paragraph('• <b>Frontend:</b> React Native (Expo SDK 51) &amp; Flutter (Cross-platform Web, Android, iOS)', b2_style),
    Paragraph('• <b>Backend:</b> FastAPI (Python REST microservice on port 8000 with in-memory AI inference)', b2_style),
    Paragraph('• <b>Database &amp; BaaS:</b> Supabase (managed PostgreSQL, Row-Level Security, Auth, File Storage)', b2_style),
    Paragraph('• <b>Programming Languages:</b> Python, JavaScript / TypeScript, Dart', b2_style),
    Paragraph('• <b>AI/ML Models:</b> MobileNetV2 CNN (Disease), Random Forest Classifier (Recommendation: 99.55%), Random Forest Regressor (Yield: 94.49%) + FAO/ICAR Hybrid Weather Engine', b2_style),
    Paragraph('• <b>Weather &amp; Geocoding:</b> Open-Meteo Weather &amp; Reverse-Geocoding APIs (Live GPS tracking)', b2_style),
    Paragraph('• <b>Core Datasets:</b> PlantVillage (87k images), crop_yield.csv (19.3k records), crop_recommendation_v1.csv', b2_style),
]

frame_p2.addFromList(story_p2, can_p2)
can_p2.save()
packet_p2.seek(0)
overlay_p2 = pypdf.PdfReader(packet_p2).pages[0]


# ==========================================
# 2. PAGE 3 OVERLAY (Special Modules Update)
# ==========================================
packet_p3 = io.BytesIO()
can_p3 = canvas.Canvas(packet_p3, pagesize=letter)

# Cover Section 5 & 6 on Page 3 (from y=66 to y=610, x=23 to 565)
can_p3.setFillColor(colors.white)
can_p3.rect(23, 66, 542, 544, fill=True, stroke=False)

# Restore watermark behind text
import os
if os.path.exists('watermark.png'):
    try:
        can_p3.drawImage('watermark.png', 68.5, 224.25, width=451.25, height=261.4, mask='auto')
    except Exception as e:
        print('Watermark draw note:', e)

frame_p3 = Frame(26, 68, 534, 538, leftPadding=2, bottomPadding=4, rightPadding=4, topPadding=4, id='p3_frame')

h3_style = ParagraphStyle(
    'P3H3',
    fontName='Times-Bold',
    fontSize=11.5,
    leading=14.5,
    textColor=colors.black,
    spaceAfter=4,
    spaceBefore=5
)
b3_style = ParagraphStyle(
    'P3Bullet',
    fontName='Times-Roman',
    fontSize=9.2,
    leading=12.0,
    textColor=colors.black,
    leftIndent=14,
    firstLineIndent=-10,
    spaceAfter=2.8
)

story_p3 = [
    Paragraph('5. Special Modules:', h3_style),
    Paragraph('• <b>AI Crop Disease Detection:</b> Identifies 38 crop disease categories from leaf photographs using a MobileNetV2 CNN (&gt;94% confidence) and provides targeted organic/chemical treatment remedies.', b3_style),
    Paragraph('• <b>Location-Based Dual-AI Crop Recommendation:</b> Recommends optimal crops for a farmer’s land using a 99.55% accurate Random Forest Classifier fusing live Open-Meteo GPS weather with district soil metrics, cross-referenced against regional oversupply trends.', b3_style),
    Paragraph('• <b>Real-Time Dynamic Crop Yield Forecasting:</b> Calculates expected harvest yields (in Quintals &amp; Metric Tonnes) for the farmer’s entered acreage (1, 2, 5, 10 Acres) using a 94.49% accurate Random Forest Regressor combined with FAO/ICAR meteorological stress adjustments.', b3_style),
    Paragraph('• <b>Farm Equipment Rental Marketplace:</b> Connects machinery owners and smallholder farmers via interactive map search, date-range booking, transparent daily rental pricing, and rating systems.', b3_style),
    Paragraph('• <b>Farmer–Worker Connectivity:</b> Agricultural gig board enabling farmers to post seasonal farm jobs and local agricultural laborers to express one-tap hiring interest.', b3_style),
    Paragraph('• <b>Multilingual &amp; Voice Advisory:</b> Delivers agricultural guidance and speech-enabled accessibility in regional Indian languages (Hindi, Marathi) for low-literacy farmers.', b3_style),
    Spacer(1, 6),
    Paragraph('6. Expected Outcomes:', h3_style),
    Paragraph('• A fully functional digital platform integrating multiple essential agricultural services.', b3_style),
    Paragraph('• Accurate AI-based crop disease detection with immediate diagnostic guidance.', b3_style),
    Paragraph('• Reliable location-based dual-AI crop recommendations and dynamic yield forecasting.', b3_style),
    Paragraph('• Simplified farming decisions through reduced manual parameter input.', b3_style),
    Paragraph('• Improved access to agricultural machinery via a transparent equipment rental marketplace.', b3_style),
    Paragraph('• Better coordination and wage discovery between farmers and agricultural workers.', b3_style),
    Paragraph('• Enhanced accessibility through multilingual text and voice support in regional Indian languages.', b3_style),
    Paragraph('• Increased efficiency, harvest yields, and profitability for farmers using a unified digital platform.', b3_style),
]

frame_p3.addFromList(story_p3, can_p3)
can_p3.save()
packet_p3.seek(0)
overlay_p3 = pypdf.PdfReader(packet_p3).pages[0]


# ==========================================
# 3. PAGE 7 OVERLAY (Review No. 1 Progress)
# ==========================================
packet_p7 = io.BytesIO()
can_p7 = canvas.Canvas(packet_p7, pagesize=letter)

# Cover old date '08.08.2026' completely (x: 462 to 555, y: 670 to 688)
can_p7.setFillColor(colors.white)
can_p7.rect(462, 670, 92, 18, fill=True, stroke=False)
can_p7.setFillColor(colors.HexColor('#111111'))
can_p7.setFont('Helvetica-Bold', 10.5)
can_p7.drawString(472, 674, '24.09.2026')

# Frame for Progress Review Report (x: 62 to 536, width=474, y: 104 to 642)
frame_p7 = Frame(62, 104, 474, 538, leftPadding=4, bottomPadding=4, rightPadding=4, topPadding=4, id='p7_frame')

r1_heading = ParagraphStyle(
    'R1Heading',
    fontName='Helvetica-Bold',
    fontSize=9.0,
    leading=11.2,
    textColor=colors.HexColor('#1B5E20'),
    spaceAfter=2,
    spaceBefore=3
)
r1_body = ParagraphStyle(
    'R1Body',
    fontName='Helvetica',
    fontSize=7.1,
    leading=9.1,
    textColor=colors.HexColor('#222222'),
    spaceAfter=1.8
)
r1_bullet = ParagraphStyle(
    'R1Bullet',
    fontName='Helvetica',
    fontSize=6.9,
    leading=8.8,
    textColor=colors.HexColor('#2E2E2E'),
    leftIndent=8,
    firstLineIndent=-5,
    spaceAfter=1.2
)
r1_metric = ParagraphStyle(
    'R1Metric',
    fontName='Helvetica-Bold',
    fontSize=7.1,
    leading=9.2,
    textColor=colors.HexColor('#0D47A1'),
    leftIndent=8,
    spaceAfter=1.5
)

# Evaluation matrix table (width = 98 + 152 + 148 + 62 = 460)
table_data = [
    [
        Paragraph('<b>Module / Model</b>', ParagraphStyle('TH', fontName='Helvetica-Bold', fontSize=6.3, leading=7.5, textColor=colors.white)),
        Paragraph('<b>Architecture / Dataset</b>', ParagraphStyle('TH', fontName='Helvetica-Bold', fontSize=6.3, leading=7.5, textColor=colors.white)),
        Paragraph('<b>Accuracy / Performance</b>', ParagraphStyle('TH', fontName='Helvetica-Bold', fontSize=6.3, leading=7.5, textColor=colors.white)),
        Paragraph('<b>Status</b>', ParagraphStyle('TH', fontName='Helvetica-Bold', fontSize=6.3, leading=7.5, textColor=colors.white)),
    ],
    [
        Paragraph('Leaf Disease Diagnosis', ParagraphStyle('TD', fontName='Helvetica', fontSize=6.0, leading=7.2)),
        Paragraph('MobileNetV2 CNN (PlantVillage 38 classes)', ParagraphStyle('TD', fontName='Helvetica', fontSize=6.0, leading=7.2)),
        Paragraph('94.2% Validation Accuracy (&lt;20ms latency)', ParagraphStyle('TD', fontName='Helvetica-Bold', fontSize=6.0, leading=7.2, textColor=colors.HexColor('#1B5E20'))),
        Paragraph('Trained &amp; Active', ParagraphStyle('TD', fontName='Helvetica-Bold', fontSize=6.0, leading=7.2, textColor=colors.HexColor('#2E7D32'))),
    ],
    [
        Paragraph('Crop Recommender', ParagraphStyle('TD', fontName='Helvetica', fontSize=6.0, leading=7.2)),
        Paragraph('Random Forest (N, P, K, pH, climate)', ParagraphStyle('TD', fontName='Helvetica', fontSize=6.0, leading=7.2)),
        Paragraph('99.55% Classification Accuracy (22 crops)', ParagraphStyle('TD', fontName='Helvetica-Bold', fontSize=6.0, leading=7.2, textColor=colors.HexColor('#1B5E20'))),
        Paragraph('Trained &amp; Active', ParagraphStyle('TD', fontName='Helvetica-Bold', fontSize=6.0, leading=7.2, textColor=colors.HexColor('#2E7D32'))),
    ],
    [
        Paragraph('Crop Yield Forecasting', ParagraphStyle('TD', fontName='Helvetica', fontSize=6.0, leading=7.2)),
        Paragraph('RF Regressor + Hybrid FAO/ICAR (19.3k rows)', ParagraphStyle('TD', fontName='Helvetica', fontSize=6.0, leading=7.2)),
        Paragraph('R² = 0.9449 (94.49%), MAE = 0.99 t/ha', ParagraphStyle('TD', fontName='Helvetica-Bold', fontSize=6.0, leading=7.2, textColor=colors.HexColor('#1B5E20'))),
        Paragraph('Trained &amp; Active', ParagraphStyle('TD', fontName='Helvetica-Bold', fontSize=6.0, leading=7.2, textColor=colors.HexColor('#2E7D32'))),
    ]
]
t = Table(table_data, colWidths=[98, 154, 146, 62])
t.setStyle(TableStyle([
    ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#2E7D32')),
    ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
    ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
    ('BOTTOMPADDING', (0, 0), (-1, -1), 1.5),
    ('TOPPADDING', (0, 0), (-1, -1), 1.5),
    ('LEFTPADDING', (0, 0), (-1, -1), 2.5),
    ('RIGHTPADDING', (0, 0), (-1, -1), 2.5),
    ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#C8E6C9')),
    ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.HexColor('#F9FDF9'), colors.HexColor('#FFFFFF')]),
]))

story_p7 = [
    Paragraph('<b>1. Objectives Scheduled for Review 1 (Milestone 1):</b>', r1_heading),
    Paragraph('Architecture finalization, open agricultural dataset verification, baseline AI/ML model training, asynchronous FastAPI REST backend development, and cross-platform mobile interface implementation with geolocation.', r1_body),
    
    Paragraph('<b>2. Detailed Implementation Progress &amp; Deliverables Completed:</b>', r1_heading),
    Paragraph('• <b>Leaf Disease Diagnosis (MobileNetV2 CNN):</b> Integrated pre-trained CNN model (38 PlantVillage classes, 87,000+ images across 14 crops). Automatic 224x224 RGB image normalization with &gt;94% diagnostic accuracy and advisory treatment generation.', r1_bullet),
    Paragraph('• <b>Crop Recommendation Classifier (Random Forest):</b> Trained Scikit-Learn classifier on 2,200 validated agro-meteorological records achieving <b>99.55% accuracy</b> across 22 crops based on soil nutrients (N, P, K, pH), temperature, and precipitation.', r1_bullet),
    Paragraph('• <b>Crop Yield Forecasting Regressor (Random Forest + Hybrid Physics):</b> Trained regression pipeline on <b>19,327 real Indian farm records</b> achieving <b>94.49% accuracy (R² = 0.9449, MAE = 0.99 t/ha)</b> across 55 crops. Engineered FAO/ICAR biological temperature penalty curves and moisture response multipliers adapting yields dynamically to live Open-Meteo GPS weather.', r1_bullet),
    
    # Insert Table
    Spacer(1, 1),
    t,
    Spacer(1, 1),
    
    Paragraph('• <b>FastAPI AI Microservice (:8000):</b> Deployed asynchronous backend microservice exposing endpoints: /predict-disease, /predict-yield, and /recommend-crops-with-yield with in-memory caching and &lt;5ms inference latency.', r1_bullet),
    Paragraph('• <b>Cross-Platform Mobile Application:</b> Developed modern React Native (Expo SDK 51) client with Material 3 styling. Implemented live GPS reverse-geocoding (Pune district), interactive <b>Farm Land Size Selector (1, 2, 5, 10 Acres + custom input)</b>, real-time dynamic yield recalculation in Quintals and Tonnes, equipment listings, and labor gig board.', r1_bullet),
    Paragraph('• <b>Cloud Backend (Supabase):</b> Configured PostgreSQL schema with Row-Level Security (RLS) for equipment marketplace, user authentication, and labor matching.', r1_bullet),

    Paragraph('<b>3. Engineering Challenges &amp; Solutions Overcome:</b>', r1_heading),
    Paragraph('• <i>Synthetic Data Resolution:</i> Audited extended soil datasets, identified non-predictive uniform synthetic data, and pivoted to empirical benchmark datasets achieving 99.55% classification and 94.49% regression accuracy.', r1_bullet),
    Paragraph('• <i>Snapshot Weather Paradox:</i> Developed Hybrid AI + Agronomic physics layer to prevent single-day weather anomalies from distorting seasonal yield forecasts, ensuring biologically realistic boundaries.', r1_bullet),

    Paragraph('<b>4. Review 1 Milestone Status &amp; Progress Score:</b>', r1_heading),
    Paragraph('Core AI/ML Pipelines: <b>100%</b> | Backend REST APIs: <b>95%</b> | Mobile Client Workflows: <b>85%</b> | <b>Overall Review 1 Completion: ~75%</b>', r1_metric),

    Paragraph('<b>5. Targeted Deliverables for Review 2 (Milestone 2):</b>', r1_heading),
    Paragraph('• Integration of Indic language translation and voice-assisted TTS/STT interfaces (AI4Bharat / Bhashini).<br/>• Offline-first SQLite data synchronization and field testing with farming communities in Pune district.<br/>• Payment simulation for equipment booking deposits and confirmation workflows.', r1_bullet),
]

frame_p7.addFromList(story_p7, can_p7)
can_p7.save()
packet_p7.seek(0)
overlay_p7 = pypdf.PdfReader(packet_p7).pages[0]


# ==========================================
# 4. MERGE OVERLAYS INTO NEW PDF
# ==========================================
for idx, page in enumerate(reader.pages):
    if idx == 1:   # Page 2
        page.merge_page(overlay_p2)
    elif idx == 2: # Page 3
        page.merge_page(overlay_p3)
    elif idx == 6: # Page 7
        page.merge_page(overlay_p7)
    writer.add_page(page)

with open(OUTPUT_PDF, 'wb') as f:
    writer.write(f)

print(f"Successfully generated updated synopsis PDF at:\n  {OUTPUT_PDF}")
