"""
Image serving endpoints for BLOB-stored lesion images
"""
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session
from backend.database import get_db
from backend import models
from backend.security import get_current_user
import base64

router = APIRouter()

@router.get("/{lesion_id}")
def get_lesion_image(
    lesion_id: int,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user)
):
    """
    Simple endpoint to serve lesion images - matches frontend expectation
    """
    return get_lesion_image_blob(lesion_id, db, user)

@router.get("/lesions/{lesion_id}/image")
def get_lesion_image_blob(
    lesion_id: int,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user)
):
    """
    Serve lesion image from MySQL BLOB storage
    Returns the raw image data with proper Content-Type header
    """
    # Get the lesion
    lesion = db.query(models.Lesion).filter(models.Lesion.lesion_id == lesion_id).first()
    if not lesion:
        raise HTTPException(status_code=404, detail="Lesion not found")
    
    # Check if user has access (patients can only see their own lesions, doctors can see all)
    if user.role == "PATIENT":
        # Get patient_id for this user
        patient = db.query(models.Patient).filter(models.Patient.user_id == user.user_id).first()
        if not patient or patient.patient_id != lesion.patient_id:
            raise HTTPException(status_code=403, detail="Access denied")
    
    # Check if BLOB data exists
    if not lesion.image_blob:
        # Fallback to file path if no BLOB data
        if lesion.image_path:
            raise HTTPException(status_code=404, detail="Image is stored as file path, not BLOB. Use file serving endpoint.")
        else:
            raise HTTPException(status_code=404, detail="No image data found")
    
    # Serve the image
    content_type = lesion.image_content_type or "image/jpeg"
    
    return Response(
        content=lesion.image_blob,
        media_type=content_type,
        headers={
            "Content-Disposition": f'inline; filename="{lesion.image_filename or f"lesion_{lesion_id}.jpg"}"'
        }
    )

@router.get("/lesions/{lesion_id}/image/info") 
def get_lesion_image_info(
    lesion_id: int,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user)
):
    """
    Get metadata about the lesion image (size, type, storage method)
    """
    lesion = db.query(models.Lesion).filter(models.Lesion.lesion_id == lesion_id).first()
    if not lesion:
        raise HTTPException(status_code=404, detail="Lesion not found")
    
    # Check access permissions
    if user.role == "PATIENT":
        patient = db.query(models.Patient).filter(models.Patient.user_id == user.user_id).first()
        if not patient or patient.patient_id != lesion.patient_id:
            raise HTTPException(status_code=403, detail="Access denied")
    
    return {
        "lesion_id": lesion_id,
        "storage_type": "blob" if lesion.image_blob else "file_path",
        "image_path": lesion.image_path,
        "image_filename": lesion.image_filename,
        "image_content_type": lesion.image_content_type,
        "image_size": lesion.image_size,
        "has_blob_data": bool(lesion.image_blob),
        "blob_size": len(lesion.image_blob) if lesion.image_blob else 0
    }

@router.get("/lesions/{lesion_id}/image/base64")
def get_lesion_image_base64(
    lesion_id: int,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user)
):
    """
    Get lesion image as base64-encoded string (useful for frontend display)
    """
    lesion = db.query(models.Lesion).filter(models.Lesion.lesion_id == lesion_id).first()
    if not lesion:
        raise HTTPException(status_code=404, detail="Lesion not found")
    
    # Check access permissions
    if user.role == "PATIENT":
        patient = db.query(models.Patient).filter(models.Patient.user_id == user.user_id).first()
        if not patient or patient.patient_id != lesion.patient_id:
            raise HTTPException(status_code=403, detail="Access denied")
    
    if not lesion.image_blob:
        raise HTTPException(status_code=404, detail="No BLOB image data found")
    
    # Encode to base64
    image_b64 = base64.b64encode(lesion.image_blob).decode('utf-8')
    content_type = lesion.image_content_type or "image/jpeg"
    
    return {
        "lesion_id": lesion_id,
        "image_data": f"data:{content_type};base64,{image_b64}",
        "filename": lesion.image_filename,
        "content_type": content_type,
        "size": lesion.image_size
    }