"""Fixed values for room bookings (spec section 6)."""

from enum import StrEnum


class BookingStatus(StrEnum):
    PENDING_PROTOCOL = "PENDING_PROTOCOL"
    PENDING_OWNER = "PENDING_OWNER"
    SETUP_IN_PROGRESS = "SETUP_IN_PROGRESS"
    CONFIRMED = "CONFIRMED"
    REJECTED = "REJECTED"
    CANCELLED = "CANCELLED"


class DisplayStatus(StrEnum):
    """What a reader sees: the six statuses, plus COMPLETED for a confirmed booking that ended."""

    PENDING_PROTOCOL = "PENDING_PROTOCOL"
    PENDING_OWNER = "PENDING_OWNER"
    SETUP_IN_PROGRESS = "SETUP_IN_PROGRESS"
    CONFIRMED = "CONFIRMED"
    REJECTED = "REJECTED"
    CANCELLED = "CANCELLED"
    COMPLETED = "COMPLETED"


class MeetingType(StrEnum):
    INTERNAL = "INTERNAL"
    EXTERNAL = "EXTERNAL"
    INTERNAL_WITH_GOVERNOR = "INTERNAL_WITH_GOVERNOR"
    EXTERNAL_WITH_GOVERNOR = "EXTERNAL_WITH_GOVERNOR"


class ReviewStage(StrEnum):
    PROTOCOL = "PROTOCOL"
    OWNER = "OWNER"


class ReviewDecision(StrEnum):
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    NOT_REQUIRED = "NOT_REQUIRED"


class ReviewMessageKind(StrEnum):
    """What a Protocol's saved message is for: an approve note or a reject reason."""

    APPROVE = "APPROVE"
    REJECT = "REJECT"


class RejectedBy(StrEnum):
    PROTOCOL = "PROTOCOL"
    OWNER = "OWNER"
    SYSTEM = "SYSTEM"


class ITStatus(StrEnum):
    RECEIVED = "RECEIVED"
    ASSIGNED = "ASSIGNED"
    READY = "READY"


class BookingRoute(StrEnum):
    R1 = "R1"
    R2 = "R2"
    R3 = "R3"
    R4 = "R4"


class BookingStep(StrEnum):
    """The steps in the answer of the check endpoint."""

    PROTOCOL = "PROTOCOL"
    OWNER = "OWNER"
    IT_SETUP = "IT_SETUP"
    CONFIRMED = "CONFIRMED"


# A final booking never changes again. A pending one is still waiting for a reviewer.
FINAL = {BookingStatus.REJECTED, BookingStatus.CANCELLED}
PENDING = {BookingStatus.PENDING_PROTOCOL, BookingStatus.PENDING_OWNER}
# The booker can add or remove files until the booking is confirmed (owner, 16 Nov 2026).
ATTACHMENTS_OPEN = {*PENDING, BookingStatus.SETUP_IN_PROGRESS}

MASKED_TITLE = "Reserved (Private Session)"
EXPIRY_REASON = "Expired: not approved before the meeting time."
BOOKER_OFF_REASON = "Cancelled: the booker's account was turned off."
REFERENCE_PREFIX = "NBC-"


class SignerRole(StrEnum):
    """Who a request slip copy is of: the booker (អ្នកធ្វើប័ណ្ណ) and the three opinion boxes."""

    MAKER = "MAKER"
    OFFICE_HEAD = "OFFICE_HEAD"
    DEPARTMENT_HEAD = "DEPARTMENT_HEAD"
    DIRECTOR = "DIRECTOR"
