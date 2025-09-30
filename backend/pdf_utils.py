"""
PDF Generation utilities for appointments
"""
import os
from datetime import datetime
from reportlab.lib.pagesizes import letter, A4
from reportlab.lib.styles import StyleSheet1, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.lib.colors import HexColor
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_RIGHT
from backend.models import Appointment, Patient, Doctor, User
from backend.database import get_db
from sqlalchemy.orm import Session


def generate_appointment_pdf(appointment: Appointment, db: Session) -> bytes:
    """
    Generate a PDF confirmation for an appointment
    Returns the PDF as bytes
    """
    # Get related data
    patient = db.query(Patient).filter(Patient.patient_id == appointment.patient_id).first()
    doctor = db.query(Doctor).filter(Doctor.doctor_id == appointment.doctor_id).first()
    patient_user = db.query(User).filter(User.user_id == patient.user_id).first() if patient else None
    doctor_user = db.query(User).filter(User.user_id == doctor.user_id).first() if doctor else None
    
    # Create PDF in memory
    from io import BytesIO
    buffer = BytesIO()
    
    # Create document
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=72,
        leftMargin=72,
        topMargin=72,
        bottomMargin=18
    )
    
    # Define styles
    styles = StyleSheet1()
    styles.add(ParagraphStyle(
        name='Title',
        parent=styles['Heading1'],
        fontSize=24,
        spaceAfter=30,
        alignment=TA_CENTER,
        textColor=HexColor('#2563eb')
    ))
    styles.add(ParagraphStyle(
        name='Heading',
        parent=styles['Heading2'],
        fontSize=16,
        spaceAfter=12,
        textColor=HexColor('#1f2937')
    ))
    styles.add(ParagraphStyle(
        name='Normal',
        parent=styles['Normal'],
        fontSize=12,
        spaceAfter=12
    ))
    styles.add(ParagraphStyle(
        name='Footer',
        parent=styles['Normal'],
        fontSize=10,
        alignment=TA_CENTER,
        textColor=HexColor('#6b7280')
    ))
    
    # Build content
    story = []
    
    # Header
    story.append(Paragraph("Appointment Confirmation", styles['Title']))
    story.append(Spacer(1, 20))
    
    # Appointment Details
    story.append(Paragraph("Appointment Details", styles['Heading']))
    
    appointment_data = [
        ['Appointment ID:', f"#{appointment.appointment_id}"],
        ['Date & Time:', appointment.appointment_date.strftime('%A, %B %d, %Y at %I:%M %p')],
        ['Status:', appointment.status],
        ['Reason:', appointment.reason or 'General consultation'],
    ]
    
    appointment_table = Table(appointment_data, colWidths=[2*inch, 4*inch])
    appointment_table.setStyle(TableStyle([
        ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
        ('FONTNAME', (0, 0), (0, -1), 'Helvetica-Bold'),
        ('FONTNAME', (1, 0), (1, -1), 'Helvetica'),
        ('FONTSIZE', (0, 0), (-1, -1), 12),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
        ('TOPPADDING', (0, 0), (-1, -1), 8),
    ]))
    story.append(appointment_table)
    story.append(Spacer(1, 20))
    
    # Patient Information
    if patient and patient_user:
        story.append(Paragraph("Patient Information", styles['Heading']))
        
        patient_data = [
            ['Name:', f"{patient.first_name} {patient.last_name}"],
            ['Patient ID:', f"#{patient.patient_id}"],
            ['Email:', patient_user.email],
            ['Age:', f"{patient.age} years" if patient.age else 'Not specified'],
            ['Gender:', patient.gender or 'Not specified'],
        ]
        
        patient_table = Table(patient_data, colWidths=[2*inch, 4*inch])
        patient_table.setStyle(TableStyle([
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('FONTNAME', (0, 0), (0, -1), 'Helvetica-Bold'),
            ('FONTNAME', (1, 0), (1, -1), 'Helvetica'),
            ('FONTSIZE', (0, 0), (-1, -1), 12),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
            ('TOPPADDING', (0, 0), (-1, -1), 8),
        ]))
        story.append(patient_table)
        story.append(Spacer(1, 20))
    
    # Doctor Information
    if doctor and doctor_user:
        story.append(Paragraph("Doctor Information", styles['Heading']))
        
        doctor_data = [
            ['Doctor:', f"Dr. {doctor_user.username}"],
            ['Doctor ID:', f"#{doctor.doctor_id}"],
            ['Specialization:', doctor.specialization or 'General Medicine'],
            ['Email:', doctor_user.email],
        ]
        
        doctor_table = Table(doctor_data, colWidths=[2*inch, 4*inch])
        doctor_table.setStyle(TableStyle([
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('FONTNAME', (0, 0), (0, -1), 'Helvetica-Bold'),
            ('FONTNAME', (1, 0), (1, -1), 'Helvetica'),
            ('FONTSIZE', (0, 0), (-1, -1), 12),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
            ('TOPPADDING', (0, 0), (-1, -1), 8),
        ]))
        story.append(doctor_table)
        story.append(Spacer(1, 20))
    
    # Important Notes
    story.append(Paragraph("Important Notes", styles['Heading']))
    notes = [
        "• Please arrive 15 minutes before your scheduled appointment time",
        "• Bring a valid ID and any relevant medical records",
        "• If you need to reschedule or cancel, please contact us at least 24 hours in advance",
        "• Your appointment confirmation number is required for check-in"
    ]
    
    for note in notes:
        story.append(Paragraph(note, styles['Normal']))
    
    story.append(Spacer(1, 30))
    
    # Footer
    generated_time = datetime.now().strftime('%B %d, %Y at %I:%M %p')
    story.append(Paragraph(f"Generated on {generated_time}", styles['Footer']))
    story.append(Paragraph("AI Skin Lesion Diagnosis System", styles['Footer']))
    
    # Build PDF
    doc.build(story)
    
    # Get PDF bytes
    pdf_bytes = buffer.getvalue()
    buffer.close()
    
    return pdf_bytes


def save_appointment_pdf(appointment: Appointment, db: Session, upload_to_azure: bool = True) -> str:
    """
    Generate and save appointment PDF
    Returns the file path or URL
    """
    pdf_bytes = generate_appointment_pdf(appointment, db)
    
    # Create filename
    date_str = appointment.appointment_date.strftime('%Y%m%d_%H%M')
    filename = f"appointment_{appointment.appointment_id}_{date_str}.pdf"
    
    if upload_to_azure:
        try:
            from backend.azure_blob import upload_bytes_get_url
            url = upload_bytes_get_url(pdf_bytes, filename, content_type='application/pdf')
            return url
        except ImportError:
            # Fall back to local storage if Azure not available
            pass
    
    # Save locally
    local_dir = os.path.join(os.getcwd(), 'uploads', 'appointments')
    os.makedirs(local_dir, exist_ok=True)
    
    file_path = os.path.join(local_dir, filename)
    with open(file_path, 'wb') as f:
        f.write(pdf_bytes)
    
    return f"/uploads/appointments/{filename}"