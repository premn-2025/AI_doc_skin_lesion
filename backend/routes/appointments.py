from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from backend.database import get_db
from backend import crud, schemas, models
from backend.security import require_roles, get_current_user
from pydantic import BaseModel
from backend.notify import NotificationHub
from backend.pdf_utils import save_appointment_pdf

router = APIRouter()

# Accept both with and without trailing slash
@router.post("/", response_model=schemas.AppointmentOut)
@router.post("", response_model=schemas.AppointmentOut)
def create_appointment(
    data: schemas.AppointmentCreate,
    db: Session = Depends(get_db),
    user: models.User = Depends(require_roles("PATIENT", "ADMIN")),
):
    # DEBUG: Log incoming request data
    print(f"🔍 APPOINTMENT REQUEST DEBUG:")
    print(f"   User: {user.username} (ID: {user.user_id}, Role: {user.role})")
    print(f"   Request Data: patient_id={data.patient_id}, doctor_id={data.doctor_id}")
    print(f"   Appointment Date: {data.appointment_date} (type: {type(data.appointment_date)})")
    print(f"   Reason: {data.reason}")
    
    # Patients may only create for themselves
    role = (user.role or "").upper()
    if role == "PATIENT":
        # find patient's id
        patient = db.query(models.Patient).filter(models.Patient.user_id == user.user_id).first()
        if not patient or patient.patient_id != data.patient_id:
            raise HTTPException(status_code=403, detail="Cannot create for another patient")
    # Conflict checks
    from datetime import timedelta
    import os
    appt_dt = data.appointment_date
    weekday = appt_dt.weekday()
    hhmm = appt_dt.strftime("%H:%M")
    
    print(f"   Parsed: weekday={weekday}, time={hhmm}")
    
    avail = db.query(models.DoctorAvailability).filter(
        models.DoctorAvailability.doctor_id == data.doctor_id,
        models.DoctorAvailability.weekday == weekday,
    ).all()
    
    print(f"   Found {len(avail)} availability records:")
    for a in avail:
        print(f"     - {a.start_time} to {a.end_time}")
    
    within = any(a.start_time <= hhmm < a.end_time for a in avail)
    print(f"   Time within availability: {within}")
    
    if not within:
        print(f"   ❌ REJECTING: {hhmm} not within any availability window")
        raise HTTPException(status_code=400, detail="Selected time is outside doctor's availability")

    duration_min = int(os.getenv("APPOINTMENT_DURATION_MINUTES", "30"))
    end_dt = appt_dt + timedelta(minutes=duration_min)
    existing = db.query(models.Appointment).filter(
        models.Appointment.doctor_id == data.doctor_id,
        models.Appointment.appointment_date < end_dt,
    ).all()
    for e in existing:
        e_end = e.appointment_date + timedelta(minutes=duration_min)
        if not (e_end <= appt_dt or e.appointment_date >= end_dt):
            raise HTTPException(status_code=400, detail="Time slot already booked")

    # Create appointment
    appointment = crud.create_appointment(db, data)
    
    # Generate PDF confirmation
    try:
        pdf_url = save_appointment_pdf(appointment, db, upload_to_azure=True)
        print(f"Generated appointment PDF: {pdf_url}")
    except Exception as e:
        print(f"Failed to generate appointment PDF: {e}")
        # Don't fail the appointment creation if PDF generation fails
    
    return appointment

@router.get("/", response_model=list[schemas.AppointmentOut])
@router.get("", response_model=list[schemas.AppointmentOut])
def get_appointments(db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    role = (user.role or "").upper()
    q = db.query(models.Appointment)
    if role == "ADMIN":
        return q.all()
    if role == "DOCTOR":
        doctor = db.query(models.Doctor).filter(models.Doctor.user_id == user.user_id).first()
        if not doctor:
            return []
        return q.filter(models.Appointment.doctor_id == doctor.doctor_id).all()
    # default PATIENT
    patient = db.query(models.Patient).filter(models.Patient.user_id == user.user_id).first()
    if not patient:
        return []
    return q.filter(models.Appointment.patient_id == patient.patient_id).all()


class AppointmentStatusUpdate(BaseModel):
    status: str


@router.patch("/{appointment_id}/status", response_model=schemas.AppointmentOut)
async def update_status(
    appointment_id: int,
    body: AppointmentStatusUpdate,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    app = db.query(models.Appointment).filter(models.Appointment.appointment_id == appointment_id).first()
    if not app:
        raise HTTPException(status_code=404, detail="Appointment not found")

    new_status = (body.status or "").capitalize()
    if new_status not in {"Scheduled", "Confirmed", "Completed", "Cancelled"}:
        raise HTTPException(status_code=400, detail="Invalid status")

    role = (user.role or "").upper()

    # Authorization and simple transition rules
    if role == "ADMIN":
        app.status = new_status
    elif role == "DOCTOR":
        doctor = db.query(models.Doctor).filter(models.Doctor.user_id == user.user_id).first()
        if not doctor or doctor.doctor_id != app.doctor_id:
            raise HTTPException(status_code=403, detail="Not your appointment")
        if new_status == "Confirmed" and app.status == "Scheduled":
            app.status = new_status
            # Auto-create chat room for doctor-patient pair if not exists
            exists = db.query(models.ChatRoom).filter(
                models.ChatRoom.patient_id == app.patient_id,
                models.ChatRoom.doctor_id == app.doctor_id,
            ).first()
            if not exists:
                room = models.ChatRoom(patient_id=app.patient_id, doctor_id=app.doctor_id)
                db.add(room)
        elif new_status == "Completed" and app.status in {"Scheduled", "Confirmed"}:
            app.status = new_status
        elif new_status == "Cancelled" and app.status in {"Scheduled", "Confirmed"}:
            app.status = new_status
        else:
            raise HTTPException(status_code=400, detail="Invalid transition for doctor")
    else:  # PATIENT
        patient = db.query(models.Patient).filter(models.Patient.user_id == user.user_id).first()
        if not patient or patient.patient_id != app.patient_id:
            raise HTTPException(status_code=403, detail="Not your appointment")
        if new_status == "Cancelled" and app.status in {"Scheduled", "Confirmed"}:
            app.status = new_status
        else:
            raise HTTPException(status_code=400, detail="Invalid transition for patient")

    db.add(app)
    db.commit()
    db.refresh(app)
    try:
        # Notify both doctor and patient users
        pat = db.query(models.Patient).filter(models.Patient.patient_id == app.patient_id).first()
        doc = db.query(models.Doctor).filter(models.Doctor.doctor_id == app.doctor_id).first()
        user_ids = set()
        if pat:
            user_ids.add(pat.user_id)
        if doc:
            user_ids.add(doc.user_id)
        await NotificationHub.send_many(user_ids, 'appointment_status', {
            'appointment_id': app.appointment_id,
            'status': app.status,
        })
    except Exception:
        pass
    return app
