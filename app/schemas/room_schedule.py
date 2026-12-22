from datetime import date

from pydantic import Field

from app.schemas.common import LocalTime, ResponseModel


class ScheduleItem(ResponseModel):
    """One blocking session of a room. A private booking the viewer may not see is masked:
    no booking id, reference code or requester, and a fixed title."""

    date: date
    start_time: LocalTime
    end_time: LocalTime
    booking_id: int | None
    reference_code: str | None
    title: str
    requester_name: str | None
    status: str
    is_masked: bool
    can_open: bool = Field(
        description="The viewer may open this booking (GET /bookings/{id}): the same rule as there."
    )
    is_mine: bool = Field(description="The viewer booked it.")


class RoomDaySchedule(ResponseModel):
    """One room's blocking sessions on one day; `items` is empty when the room is free all day."""

    room_id: int
    items: list[ScheduleItem]
