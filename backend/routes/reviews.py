from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from backend import crud, schemas, models
from backend.database import get_db
from backend.security import get_current_user

router = APIRouter(prefix="/reviews", tags=["reviews"])

@router.post("/", response_model=schemas.ReviewOut)
def create_review(
    review: schemas.ReviewCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Create a new review for a completed appointment"""
    # Verify that the appointment exists and is completed
    appointment = db.query(models.Appointment).filter(
        models.Appointment.appointment_id == review.appointment_id
    ).first()
    
    if not appointment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found"
        )
    
    if appointment.status != "Completed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Can only review completed appointments"
        )
    
    # Verify that the current user is the patient for this appointment
    if current_user.role != "PATIENT":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only patients can create reviews"
        )
    
    patient = db.query(models.Patient).filter(
        models.Patient.user_id == current_user.user_id
    ).first()
    
    if not patient or patient.patient_id != review.patient_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Can only review your own appointments"
        )
    
    # Validate rating range
    if review.rating < 1 or review.rating > 5:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Rating must be between 1 and 5"
        )
    
    db_review = crud.create_review(db=db, review=review)
    if not db_review:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Review already exists for this appointment"
        )
    
    return db_review

@router.get("/patient/{patient_id}", response_model=List[schemas.ReviewOut])
def get_patient_reviews(
    patient_id: int,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Get all reviews by a specific patient"""
    # Verify access - patients can only see their own reviews, admins can see all
    if current_user.role == "PATIENT":
        patient = db.query(models.Patient).filter(
            models.Patient.user_id == current_user.user_id
        ).first()
        if not patient or patient.patient_id != patient_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Can only view your own reviews"
            )
    elif current_user.role != "ADMIN":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied"
        )
    
    reviews = crud.get_reviews_by_patient(db=db, patient_id=patient_id, skip=skip, limit=limit)
    return reviews

@router.get("/doctor/{doctor_id}", response_model=List[schemas.ReviewOut])
def get_doctor_reviews(
    doctor_id: int,
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db)
):
    """Get all approved reviews for a specific doctor (public endpoint)"""
    reviews = crud.get_reviews_by_doctor(
        db=db, doctor_id=doctor_id, status="APPROVED", skip=skip, limit=limit
    )
    return reviews

@router.get("/doctor/{doctor_id}/stats")
def get_doctor_rating_stats(
    doctor_id: int,
    db: Session = Depends(get_db)
):
    """Get rating statistics for a doctor"""
    stats = crud.get_doctor_rating_stats(db=db, doctor_id=doctor_id)
    return stats

@router.get("/pending", response_model=List[schemas.ReviewOut])
def get_pending_reviews(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Get all pending reviews for admin approval"""
    if current_user.role != "ADMIN":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can view pending reviews"
        )
    
    reviews = crud.get_pending_reviews(db=db, skip=skip, limit=limit)
    return reviews

@router.put("/{review_id}/status", response_model=schemas.ReviewOut)
def update_review_status(
    review_id: int,
    admin_action: schemas.ReviewAdminAction,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Approve or reject a review (admin only)"""
    if current_user.role != "ADMIN":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admins can approve/reject reviews"
        )
    
    if admin_action.status not in ["APPROVED", "REJECTED"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Status must be APPROVED or REJECTED"
        )
    
    updated_review = crud.update_review_status(
        db=db, 
        review_id=review_id, 
        admin_action=admin_action, 
        admin_user_id=current_user.user_id
    )
    
    if not updated_review:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Review not found"
        )
    
    return updated_review

@router.get("/appointment/{appointment_id}", response_model=schemas.ReviewOut)
def get_review_by_appointment(
    appointment_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Get review for a specific appointment"""
    review = crud.get_review_by_appointment(db=db, appointment_id=appointment_id)
    
    if not review:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No review found for this appointment"
        )
    
    # Verify access
    if current_user.role == "PATIENT":
        patient = db.query(models.Patient).filter(
            models.Patient.user_id == current_user.user_id
        ).first()
        if not patient or patient.patient_id != review.patient_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied"
            )
    elif current_user.role == "DOCTOR":
        doctor = db.query(models.Doctor).filter(
            models.Doctor.user_id == current_user.user_id
        ).first()
        if not doctor or doctor.doctor_id != review.doctor_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied"
            )
    elif current_user.role != "ADMIN":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied"
        )
    
    return review
