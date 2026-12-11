class NotFoundError(Exception):
    def __init__(self, resource: str, resource_id: int) -> None:
        super().__init__(f"{resource} {resource_id} not found")


class InvalidReferenceError(Exception):
    """A request points at a related object that doesn't exist."""


class AIUnavailableError(Exception):
    """The AI model could not be reached or returned unusable output."""


class AIRefusedError(Exception):
    """The AI model declined to process the input."""


class InvalidInputError(Exception):
    """The request is well-formed but breaks a rule (e.g. a shift ending before it starts)."""
