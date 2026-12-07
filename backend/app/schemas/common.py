from datetime import UTC, datetime
from typing import Annotated

from pydantic import AfterValidator, AwareDatetime


def _to_utc(value: datetime) -> datetime:
    return value.astimezone(UTC)


# Input datetimes must carry an offset; they are normalized to UTC on the way in.
UTCDatetime = Annotated[AwareDatetime, AfterValidator(_to_utc)]
