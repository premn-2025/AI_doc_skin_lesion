from sqlalchemy.orm import Session, joinedload
from passlib.context import CryptContext
from . import models, schemas
from datetime import datetime

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def hash_password(password: str):
    return pwd_context.hash(password)

def verify_password(plain, hashed):
    return pwd_context.verify(plain, hashed)

# -----------------------
# Patient
# -----------------------
def _unique_username(db: Session, base: str) -> str:
    base = base.strip().lower().replace(' ', '.') or 'user'
    username = base
    i = 1
    while db.query(models.User).filter(models.User.username == username).first():
        i += 1
        username = f"{base}{i}"
    return username


def create_patient(db: Session, patient: schemas.PatientCreate):
    hashed = hash_password(patient.password)
    # Auto-generate username if not provided
    uname = patient.username or f"{patient.first_name}.{patient.last_name}".lower()
    if not uname or db.query(models.User).filter(models.User.username == uname).first():
        uname = _unique_username(db, uname or patient.email.split('@')[0])
    new_user = models.User(
        username=uname,
        email=patient.email,
        hashed_password=hashed,
        role="PATIENT"
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    new_patient = models.Patient(
        user_id=new_user.user_id,
        first_name=patient.first_name,
        last_name=patient.last_name,
        age=patient.age,
        gender=patient.gender
    )
    db.add(new_patient)
    db.commit()
    db.refresh(new_patient)
    # Attach user info for response
    new_patient.username = new_user.username
    new_patient.email = new_user.email
    new_patient.role = new_user.role
    return new_patient

def authenticate_patient(db: Session, email: str, password: str):
    user = db.query(models.User).filter(models.User.email == email).first()
    if not user or not verify_password(password, user.hashed_password):
        return None
    patient = db.query(models.Patient).filter(models.Patient.user_id == user.user_id).first()
    if patient:
        patient.username = user.username
        patient.email = user.email
        patient.role = user.role
    return patient

# -----------------------
# Appointments
# -----------------------
def create_appointment(db: Session, appointment: schemas.AppointmentCreate):
    new_app = models.Appointment(
        patient_id=appointment.patient_id,
        doctor_id=appointment.doctor_id,
        appointment_date=appointment.appointment_date,
        reason=appointment.reason,
        status="Scheduled"
    )
    db.add(new_app)
    db.commit()
    db.refresh(new_app)
    return new_app

# -----------------------
# Lesions
# -----------------------
def create_lesion(db: Session, lesion: schemas.LesionCreate):
    new_lesion = models.Lesion(
        patient_id=lesion.patient_id,
        image_path=lesion.image_path,
        prediction=lesion.prediction,
        created_at=datetime.utcnow(),
    )
    db.add(new_lesion)
    db.commit()
    db.refresh(new_lesion)
    return new_lesion


# -----------------------
# Reviews
# -----------------------
def _attach_review_context(review: models.Review):
    if not review:
        return review
    try:
        if getattr(review, 'patient', None) and getattr(review.patient, 'user', None):
            fallback = str(review.patient.patient_id)
            review.patient_name = f"{(review.patient.first_name or '').strip()} {(review.patient.last_name or '').strip()}".strip() or fallback  # type: ignore[attr-defined]
        if getattr(review, 'doctor', None) and getattr(review.doctor, 'user', None):
            review.doctor_name = review.doctor.user.username  # type: ignore[attr-defined]
    except Exception:
        pass
    return review


def create_review(db: Session, review: schemas.ReviewCreate):
    # Check if review already exists for this appointment
    existing_review = db.query(models.Review).filter(
        models.Review.appointment_id == review.appointment_id
    ).first()
    if existing_review:
        return None  # Review already exists
    
    new_review = models.Review(
        patient_id=review.patient_id,
        doctor_id=review.doctor_id,
        appointment_id=review.appointment_id,
        rating=review.rating,
        review_text=review.review_text,
        status="PENDING"
    )
    db.add(new_review)
    db.commit()
    db.refresh(new_review)
    _attach_review_context(new_review)
    return new_review

def get_reviews_by_patient(db: Session, patient_id: int, skip: int = 0, limit: int = 100):
    rows = (
        db.query(models.Review)
        .options(
            joinedload(models.Review.patient).joinedload(models.Patient.user),
            joinedload(models.Review.doctor).joinedload(models.Doctor.user),
        )
        .filter(models.Review.patient_id == patient_id)
        .offset(skip)
        .limit(limit)
        .all()
    )
    for r in rows:
        _attach_review_context(r)
    return rows

def get_reviews_by_doctor(db: Session, doctor_id: int, status: str = "APPROVED", skip: int = 0, limit: int = 100):
    query = db.query(models.Review).options(
        joinedload(models.Review.patient).joinedload(models.Patient.user),
        joinedload(models.Review.doctor).joinedload(models.Doctor.user),
    ).filter(models.Review.doctor_id == doctor_id)
    if status:
        query = query.filter(models.Review.status == status)
    rows = query.offset(skip).limit(limit).all()
    for r in rows:
        _attach_review_context(r)
    return rows

def get_pending_reviews(db: Session, skip: int = 0, limit: int = 100):
    rows = (
        db.query(models.Review)
        .options(
            joinedload(models.Review.patient).joinedload(models.Patient.user),
            joinedload(models.Review.doctor).joinedload(models.Doctor.user),
        )
        .filter(models.Review.status == "PENDING")
        .offset(skip)
        .limit(limit)
        .all()
    )
    for r in rows:
        _attach_review_context(r)
    return rows

def update_review_status(db: Session, review_id: int, admin_action: schemas.ReviewAdminAction, admin_user_id: int):
    review = db.query(models.Review).filter(models.Review.review_id == review_id).first()
    if not review:
        return None

    review.status = admin_action.status
    review.admin_comment = admin_action.admin_comment
    review.reviewed_by = admin_user_id
    review.reviewed_at = datetime.utcnow()
    
    db.commit()
    db.refresh(review)
    _attach_review_context(review)
    return review

def get_review_by_appointment(db: Session, appointment_id: int):
    review = (
        db.query(models.Review)
        .options(
            joinedload(models.Review.patient).joinedload(models.Patient.user),
            joinedload(models.Review.doctor).joinedload(models.Doctor.user),
        )
        .filter(models.Review.appointment_id == appointment_id)
        .first()
    )
    return _attach_review_context(review)

def get_doctor_rating_stats(db: Session, doctor_id: int):
    approved_reviews = db.query(models.Review).filter(
        models.Review.doctor_id == doctor_id,
        models.Review.status == "APPROVED"
    ).all()
    
    if not approved_reviews:
        return {"avg_rating": 0, "total_reviews": 0}
    
    total_rating = sum(review.rating for review in approved_reviews)
    avg_rating = total_rating / len(approved_reviews)
    
    return {
        "avg_rating": round(avg_rating, 2),
        "total_reviews": len(approved_reviews)
    }
