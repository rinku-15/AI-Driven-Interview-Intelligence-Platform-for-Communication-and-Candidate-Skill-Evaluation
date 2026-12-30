
from pydantic import (
    BaseModel,
    EmailStr,
    Field,
    ConfigDict,
    model_validator,
)
from typing import Any, Literal
from datetime import datetime


# =====================================================
# USER SCHEMAS
# =====================================================

class UserCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=8)
    role: Literal["candidate", "recruiter"]


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserResponse(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    role: str
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


# =====================================================
# USER PROFILE SCHEMAS
# =====================================================

class UserProfileUpdate(BaseModel):
    full_name: str | None = Field(
        default=None,
        min_length=2,
        max_length=100,
    )
    email: EmailStr | None = None


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=8)
    confirm_password: str = Field(..., min_length=8)

    @model_validator(mode="after")
    def validate_passwords(self):
        if self.new_password != self.confirm_password:
            raise ValueError(
                "New password and confirm password do not match"
            )

        if self.current_password == self.new_password:
            raise ValueError(
                "New password must be different from current password"
            )

        return self


# =====================================================
# PASSWORD RESET SCHEMAS
# =====================================================

class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=8)
    confirm_password: str = Field(..., min_length=8)

    @model_validator(mode="after")
    def validate_passwords(self):
        if self.new_password != self.confirm_password:
            raise ValueError(
                "New password and confirm password do not match"
            )

        return self


# =====================================================
# INTERVIEW SESSION SCHEMAS
# =====================================================

class InterviewSessionCreate(BaseModel):
    interview_type: str = Field(
        ...,
        min_length=1,
        max_length=50,
    )
    difficulty: str = Field(
        ...,
        min_length=1,
        max_length=30,
    )
    questions: list[dict[str, Any]] = Field(
        default_factory=list,
        max_length=20,
    )


class InterviewSessionUpdate(BaseModel):
    # Candidates can update their submitted answers.
    # They cannot submit or modify evaluation scores.
    answers: list[dict[str, Any]] | None = Field(
        default=None,
        max_length=20,
    )

    # Only allow the existing session lifecycle statuses.
    status: Literal["in_progress", "completed"] | None = None


class InterviewSessionResponse(BaseModel):
    id: int
    candidate_id: int
    interview_type: str
    difficulty: str
    status: str
    questions: list[dict[str, Any]] | None
    answers: list[dict[str, Any]] | None
    evaluation: dict[str, Any] | None = None
    started_at: datetime
    completed_at: datetime | None
    created_at: datetime
    updated_at: datetime | None

    model_config = ConfigDict(from_attributes=True)


class RecruiterInterviewSessionResponse(
    InterviewSessionResponse
):
    candidate_name: str
    candidate_email: EmailStr


# =====================================================
# ADMIN SCHEMAS
# =====================================================

class AdminUserStatusUpdate(BaseModel):
    is_active: bool
