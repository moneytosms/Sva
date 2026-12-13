"""Voice-mode agent turn contract (POST /v1/agent/turn). Mirrors ts/src/agent.ts.

The model only proposes tool calls; the browser runs them against local data,
so every call's args are checked against its tool's model before anything acts.
Not part of SCHEMAS: these are checked at runtime, not exported as JSON Schema.
"""

from __future__ import annotations

import json
from typing import Annotated, Any, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)

AGENT_MAX_MESSAGES = 24
AGENT_MAX_CONTENT = 2000
AGENT_MAX_ARGS_BYTES = 2048
AGENT_MAX_CALLS = 8

ISO_PATTERN = r"^[0-9]{4}-[0-9]{2}-[0-9]{2}(T([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9](\.[0-9]{1,3})?)?(Z|[+-][0-9]{2}:[0-9]{2})?)?$"


def _well_formed(v: str) -> str:
    v.encode("utf-8")
    return v


Id = Annotated[str, StringConstraints(min_length=1, max_length=64), AfterValidator(_well_formed)]
Short = Annotated[str, StringConstraints(min_length=1, max_length=16), AfterValidator(_well_formed)]
Label = Annotated[str, StringConstraints(min_length=1, max_length=32), AfterValidator(_well_formed)]
Text64 = Annotated[str, StringConstraints(min_length=1, max_length=64), AfterValidator(_well_formed)]
Text200 = Annotated[str, StringConstraints(min_length=1, max_length=200), AfterValidator(_well_formed)]
Text500 = Annotated[str, StringConstraints(min_length=1, max_length=500), AfterValidator(_well_formed)]
Content = Annotated[str, StringConstraints(min_length=1, max_length=AGENT_MAX_CONTENT), AfterValidator(_well_formed)]
AssistantContent = Annotated[str, StringConstraints(max_length=AGENT_MAX_CONTENT), AfterValidator(_well_formed)]
PlaceCategory = Literal["district_hospital", "blood_centre", "jan_aushadhi", "pharmacy_24x7", "diagnostic_lab", "public_toilet"]
District = Literal[
    "thiruvananthapuram", "kollam", "pathanamthitta", "alappuzha", "kottayam", "idukki", "ernakulam",
    "thrissur", "palakkad", "malappuram", "kozhikode", "wayanad", "kannur", "kasaragod",
]
AgentLocale = Literal["en", "hi", "ml"]
AgentDestination = Literal[
    "/", "/medicines", "/appointments", "/history", "/consultation", "/readings", "/documents", "/summary",
    "/inbox", "/checklists", "/circle", "/circle/sharing", "/emergency", "/blood", "/blood/ask", "/help",
    "/help/places", "/help/scam", "/help/schemes", "/settings", "/settings/language", "/settings/voice",
    "/settings/reminders", "/settings/profile", "/settings/account", "/account", "/install", "/about",
]

AGENT_TOOLS = (
    "read_today", "read_medicines", "log_dose", "start_consultation", "stop_consultation", "review_consultation",
    "confirm_field", "find_places", "navigate", "read_visit_summary", "schedule_test_reminder",
    "record_reading", "log_symptom", "add_note", "list_documents", "read_document", "list_appointments",
    "add_appointment", "refill_status", "show_emergency_card", "open_checklist", "share_with_circle",
    "ask_for_blood", "set_language", "prepare_visit",
)
AgentToolName = Literal[
    "read_today", "read_medicines", "log_dose", "start_consultation", "stop_consultation", "review_consultation",
    "confirm_field", "find_places", "navigate", "read_visit_summary", "schedule_test_reminder",
    "record_reading", "log_symptom", "add_note", "list_documents", "read_document", "list_appointments",
    "add_appointment", "refill_status", "show_emergency_card", "open_checklist", "share_with_circle",
    "ask_for_blood", "set_language", "prepare_visit",
]


class AgentModel(BaseModel):
    """Strict, no extra keys, and no explicit null: absent means absent, as in zod's optional()."""

    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)

    @model_validator(mode="before")
    @classmethod
    def _no_nulls(cls, data: Any) -> Any:
        if isinstance(data, dict) and any(v is None for v in data.values()):
            raise ValueError("explicit null is not allowed; omit the key")
        return data


class NoArgs(AgentModel):
    pass


class LogDoseArgs(AgentModel):
    medicationId: Id
    status: Literal["taken", "skipped"]


class ConfirmFieldArgs(AgentModel):
    proposalId: Id
    field: Literal["name", "strength", "dose", "frequency", "timing", "duration"]
    answer: Literal["yes", "no"]
    correction: Text200 | None = None


class FindPlacesArgs(AgentModel):
    category: PlaceCategory
    district: District | None = None
    accessible: bool | None = None


class NavigateArgs(AgentModel):
    path: AgentDestination


class ScheduleTestReminderArgs(AgentModel):
    inSeconds: int = Field(ge=10, le=600)


class RecordReadingArgs(AgentModel):
    kind: Literal["bp", "sugar", "weight", "temperature", "pulse", "spo2"]
    value: Label
    unit: Short | None = None


class TextArgs(AgentModel):
    text: Text500


class ReadDocumentArgs(AgentModel):
    documentId: Id


class AddAppointmentArgs(AgentModel):
    title: Text200
    when: Annotated[str, StringConstraints(pattern=ISO_PATTERN)]
    place: Text200 | None = None


class OpenChecklistArgs(AgentModel):
    kind: Text64 | None = None


class ShareWithCircleArgs(AgentModel):
    what: Literal["today", "medicines", "summary"]


class SetLanguageArgs(AgentModel):
    locale: AgentLocale


AGENT_TOOL_ARGS: dict[str, type[AgentModel]] = {
    "read_today": NoArgs,
    "read_medicines": NoArgs,
    "log_dose": LogDoseArgs,
    "start_consultation": NoArgs,
    "stop_consultation": NoArgs,
    "review_consultation": NoArgs,
    "confirm_field": ConfirmFieldArgs,
    "find_places": FindPlacesArgs,
    "navigate": NavigateArgs,
    "read_visit_summary": NoArgs,
    "schedule_test_reminder": ScheduleTestReminderArgs,
    "record_reading": RecordReadingArgs,
    "log_symptom": TextArgs,
    "add_note": TextArgs,
    "list_documents": NoArgs,
    "read_document": ReadDocumentArgs,
    "list_appointments": NoArgs,
    "add_appointment": AddAppointmentArgs,
    "refill_status": NoArgs,
    "show_emergency_card": NoArgs,
    "open_checklist": OpenChecklistArgs,
    "share_with_circle": ShareWithCircleArgs,
    "ask_for_blood": NoArgs,
    "set_language": SetLanguageArgs,
    "prepare_visit": NoArgs,
}
assert tuple(AGENT_TOOL_ARGS) == AGENT_TOOLS


def _compact_bytes(v: Any) -> int:
    return len(json.dumps(v, separators=(",", ":"), ensure_ascii=False).encode("utf-8"))


class AgentToolCall(AgentModel):
    id: Id
    name: AgentToolName
    args: dict[str, Any]

    @model_validator(mode="after")
    def _args_match_tool(self) -> AgentToolCall:
        if _compact_bytes(self.args) > AGENT_MAX_ARGS_BYTES:
            raise ValueError("tool args exceed 2 KB")
        AGENT_TOOL_ARGS[self.name].model_validate(self.args)
        return self


ToolCalls = Annotated[list[AgentToolCall], Field(min_length=1, max_length=AGENT_MAX_CALLS)]


class UserMessage(AgentModel):
    role: Literal["user"]
    content: Content


class AssistantMessage(AgentModel):
    role: Literal["assistant"]
    content: AssistantContent
    toolCalls: ToolCalls | None = None


class ToolMessage(AgentModel):
    role: Literal["tool"]
    toolCallId: Id
    content: Content


AgentMessage = Annotated[UserMessage | AssistantMessage | ToolMessage, Field(discriminator="role")]


class AgentTurnRequest(AgentModel):
    locale: AgentLocale
    messages: Annotated[list[AgentMessage], Field(min_length=1, max_length=AGENT_MAX_MESSAGES)]
    tools: Annotated[list[AgentToolName], Field(max_length=len(AGENT_TOOLS))]

    @field_validator("tools")
    @classmethod
    def _unique_tools(cls, v: list[str]) -> list[str]:
        if len(set(v)) != len(v):
            raise ValueError("duplicate tool")
        return v


class ReplyResponse(AgentModel):
    kind: Literal["reply"]
    text: Content


class ToolCallsResponse(AgentModel):
    kind: Literal["tool_calls"]
    calls: ToolCalls


class UrgentResponse(AgentModel):
    kind: Literal["urgent"]


class UnavailableResponse(AgentModel):
    kind: Literal["unavailable"]
    reason: Literal["consent", "provider", "timeout", "credits"]


AgentTurnResponse = Annotated[
    ReplyResponse | ToolCallsResponse | UrgentResponse | UnavailableResponse,
    Field(discriminator="kind"),
]
