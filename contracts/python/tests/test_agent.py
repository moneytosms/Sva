import pytest
from pydantic import TypeAdapter, ValidationError

from sva_contracts import (
    AGENT_TOOL_ARGS,
    AGENT_TOOLS,
    AgentToolCall,
    AgentTurnRequest,
    AgentTurnResponse,
)

RESPONSE = TypeAdapter(AgentTurnResponse)

ARGS = {
    "read_today": {},
    "read_medicines": {},
    "log_dose": {"medicationId": "med-1", "status": "taken"},
    "start_consultation": {},
    "stop_consultation": {},
    "review_consultation": {},
    "confirm_field": {"proposalId": "p-1", "field": "dose", "answer": "no", "correction": "1 tablet"},
    "find_places": {"category": "blood_centre", "district": "kottayam", "accessible": True},
    "navigate": {"path": "/medicines"},
    "read_visit_summary": {},
    "schedule_test_reminder": {"inSeconds": 30},
    "record_reading": {"kind": "bp", "value": "120/80", "unit": "mmHg"},
    "log_symptom": {"text": "headache since morning"},
    "add_note": {"text": "bring the old prescription"},
    "list_documents": {},
    "read_document": {"documentId": "doc-1"},
    "list_appointments": {},
    "add_appointment": {"title": "Eye check", "when": "2026-12-20T10:30:00+05:30", "place": "Synthetic Clinic"},
    "refill_status": {},
    "show_emergency_card": {},
    "open_checklist": {"kind": "admission"},
    "share_with_circle": {"what": "today"},
    "ask_for_blood": {},
    "set_language": {"locale": "ml"},
    "prepare_visit": {},
}

USER = {"role": "user", "content": "what do I take today"}


def test_every_tool_has_args_model():
    assert list(AGENT_TOOL_ARGS) == list(AGENT_TOOLS)
    assert set(ARGS) == set(AGENT_TOOLS)


@pytest.mark.parametrize("name", AGENT_TOOLS)
def test_round_trips_each_tool_call(name):
    call = {"id": "c1", "name": name, "args": ARGS[name]}
    assert AgentToolCall.model_validate(call).model_dump() == {**call, "args": ARGS[name]}
    res = {"kind": "tool_calls", "calls": [call]}
    assert RESPONSE.validate_python(res).model_dump(mode="json")["calls"][0]["name"] == name


@pytest.mark.parametrize(
    "res",
    [
        {"kind": "reply", "text": "You have two doses today."},
        {"kind": "tool_calls", "calls": [{"id": "c1", "name": "read_today", "args": {}}]},
        {"kind": "urgent"},
        {"kind": "unavailable", "reason": "consent"},
        {"kind": "unavailable", "reason": "provider"},
        {"kind": "unavailable", "reason": "timeout"},
    ],
)
def test_round_trips_response_kinds(res):
    assert RESPONSE.validate_json(RESPONSE.dump_json(RESPONSE.validate_python(res))).model_dump(mode="json") == res


def test_round_trips_full_request():
    req = {
        "locale": "en",
        "messages": [
            USER,
            {"role": "assistant", "content": "", "toolCalls": [{"id": "c1", "name": "read_today", "args": {}}]},
            {"role": "tool", "toolCallId": "c1", "content": '{"doses":2}'},
            {"role": "assistant", "content": "You have two doses."},
        ],
        "tools": list(AGENT_TOOLS),
    }
    assert AgentTurnRequest.model_validate(req).model_dump(mode="json", exclude_none=True) == req


def test_rejects_unknown_tool_name():
    with pytest.raises(ValidationError):
        AgentToolCall.model_validate({"id": "c1", "name": "delete_everything", "args": {}})
    with pytest.raises(ValidationError):
        AgentTurnRequest.model_validate({"locale": "en", "messages": [USER], "tools": ["delete_everything"]})


def test_rejects_oversize_args():
    with pytest.raises(ValidationError):
        AgentToolCall.model_validate({"id": "c1", "name": "log_symptom", "args": {"text": "a" * 501}})
    with pytest.raises(ValidationError):
        AgentToolCall.model_validate({"id": "c1", "name": "read_today", "args": {"pad": "a" * 2100}})


def test_accepts_24_messages_and_rejects_25():
    assert AgentTurnRequest.model_validate({"locale": "en", "messages": [USER] * 24, "tools": []})
    with pytest.raises(ValidationError):
        AgentTurnRequest.model_validate({"locale": "en", "messages": [USER] * 25, "tools": []})


def test_rejects_content_over_2000_characters():
    with pytest.raises(ValidationError):
        AgentTurnRequest.model_validate({"locale": "en", "messages": [{"role": "user", "content": "a" * 2001}], "tools": []})


@pytest.mark.parametrize(
    "call",
    [
        {"name": "log_dose", "args": {"medicationId": "m", "status": "doubled"}},
        {"name": "navigate", "args": {"path": "https://example.org"}},
        {"name": "schedule_test_reminder", "args": {"inSeconds": 5}},
        {"name": "read_today", "args": {"extra": 1}},
        {"name": "record_reading", "args": {"kind": "bp", "value": "120/80", "unit": None}},
        {"name": "add_appointment", "args": {"title": "x", "when": "tomorrow"}},
    ],
)
def test_rejects_bad_args(call):
    with pytest.raises(ValidationError):
        AgentToolCall.model_validate({"id": "c1", **call})
