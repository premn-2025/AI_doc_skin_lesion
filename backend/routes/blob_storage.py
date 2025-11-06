"""
Simple BLOB storage endpoints that work without form complications
"""
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from sqlalchemy.orm import Session
from backend.database import get_db
from backend import models
from backend.security import get_current_user
import os

router = APIRouter()

@router.post("/upload-blob/{patient_id}")
def upload_lesion_blob(
    patient_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user),
):
    """
    Upload lesion image directly to MySQL BLOB storage
    Uses path parameter for patient_id to avoid form issues
    """
    print(f"🔄 BLOB Upload: patient_id={patient_id}, file={file.filename}, user={user.user_id}")
    
    # Check file type
    if not file.content_type or not file.content_type.startswith('image/'):
        raise HTTPException(status_code=400, detail="Please upload an image file")
    
    # Read file data
    try:
        data = file.file.read()
        if len(data) == 0:
            raise HTTPException(status_code=400, detail="Empty file uploaded")
        
        print(f"📊 File info: {len(data)} bytes, type: {file.content_type}")
        
        # Create new lesion with BLOB storage
        new_lesion = models.Lesion(
            patient_id=patient_id,
            image_blob=data,
            image_filename=file.filename,
            image_content_type=file.content_type,
            image_size=len(data),
            prediction="pending"  # Will be updated by ML model
        )
        
        db.add(new_lesion)
        db.commit()
        db.refresh(new_lesion)
        
        print(f"✅ BLOB stored successfully: lesion_id={new_lesion.lesion_id}")
        
        return {
            "lesion_id": new_lesion.lesion_id,
            "patient_id": patient_id,
            "filename": file.filename,
            "size": len(data),
            "content_type": file.content_type,
            "storage_type": "mysql_blob",
            "message": "Image stored successfully in MySQL BLOB"
        }
        
    except Exception as e:
        db.rollback()
        print(f"❌ BLOB storage error: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to store image: {str(e)}")

@router.get("/lesion/{lesion_id}/blob-image")
def serve_lesion_blob_image(
    lesion_id: int,
    db: Session = Depends(get_db),
    user: models.User = Depends(get_current_user)
):
    """
    Serve lesion image from BLOB storage
    """
    from fastapi import Response
    
    lesion = db.query(models.Lesion).filter(models.Lesion.lesion_id == lesion_id).first()
    if not lesion:
        raise HTTPException(status_code=404, detail="Lesion not found")
    
    if not lesion.image_blob:
        raise HTTPException(status_code=404, detail="No BLOB image data found")
    
    content_type = lesion.image_content_type or "image/jpeg"
    filename = lesion.image_filename or f"lesion_{lesion_id}.jpg"
    
    return Response(
        content=lesion.image_blob,
        media_type=content_type,
        headers={
            "Content-Disposition": f'inline; filename="{filename}"'
        }
    )