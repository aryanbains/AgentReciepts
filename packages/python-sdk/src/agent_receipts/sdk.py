import json
import threading
import urllib.parse
import urllib.request
import uuid
from datetime import datetime, timezone
from typing import Any

from .canonical import hash_value
from .crypto import public_key_from_private, sign_receipt


def _risk(action: str, resource: str) -> str:
    subject = f"{action}:{resource}".lower()
    if any(term in subject for term in ("refund", "payment", "wire", "bank")):
        return "CRITICAL"
    if action == "EMAIL_SEND" or any(
        term in subject for term in ("pii", "ssn", "health", "patient", "credentials")
    ):
        return "HIGH"
    if action in ("DB_WRITE", "FILE_WRITE", "HUMAN_ESCALATION") or any(
        term in subject for term in ("customer", "user", "memory")
    ):
        return "MEDIUM"
    return "LOW"


class AgentReceipts:
    def __init__(
        self,
        agent_id: str,
        agent_name: str,
        private_key: str,
        server_url: str,
        api_key: str | None = None,
    ):
        self.agent_id = agent_id
        self.agent_name = agent_name
        self.private_key = private_key
        self.server_url = server_url.rstrip("/")
        self.api_key = api_key
        self._lock = threading.Lock()
        self._registered = False

    def _request(
        self, path: str, method: str = "GET", body: Any | None = None
    ) -> Any:
        headers = {}
        if body is not None:
            headers["content-type"] = "application/json"
        if self.api_key:
            headers["authorization"] = f"Bearer {self.api_key}"
        request = urllib.request.Request(
            self.server_url + path,
            data=None if body is None else json.dumps(body).encode(),
            headers=headers,
            method=method,
        )
        with urllib.request.urlopen(request, timeout=30) as response:
            data = response.read().decode()
            return json.loads(data) if data else None

    def register(self) -> None:
        if self._registered:
            return
        self._request(
            "/v1/agents",
            "POST",
            {
                "agentId": self.agent_id,
                "agentName": self.agent_name,
                "publicKey": public_key_from_private(self.private_key),
            },
        )
        self._registered = True

    def log(
        self,
        *,
        action: str,
        resource: str,
        session_id: str,
        input: Any = None,
        output: Any = None,
        risk_level: str | None = None,
        duration_ms: int = 0,
        confidence: float | None = None,
        human_approved: bool = False,
        policy_version: str = "risk-v1",
        labels: dict[str, str] | None = None,
    ) -> dict[str, Any]:
        with self._lock:
            self.register()
            head = self._request("/v1/chain/head")
            metadata: dict[str, Any] = {
                "durationMs": duration_ms,
                "humanApproved": human_approved,
                "policyVersion": policy_version,
            }
            if confidence is not None:
                metadata["confidence"] = confidence
            if labels:
                metadata["labels"] = labels
            unsigned = {
                "version": "1.0",
                "id": str(uuid.uuid4()),
                "chainIndex": head["chainIndex"] + 1,
                "agentId": self.agent_id,
                "agentName": self.agent_name,
                "action": action,
                "resource": resource,
                "inputHash": hash_value(input),
                "outputHash": hash_value(output),
                "riskLevel": risk_level or _risk(action, resource),
                "timestamp": datetime.now(timezone.utc).isoformat(
                    timespec="milliseconds"
                ).replace("+00:00", "Z"),
                "prevHash": head["headHash"],
                "sessionId": session_id,
                "metadata": metadata,
            }
            receipt = sign_receipt(unsigned, self.private_key)
            return self._request("/v1/receipts", "POST", receipt)

    def verify_chain(self) -> dict[str, Any]:
        return self._request("/v1/chain/verify", "POST")

    def export_audit(self, format: str = "json") -> str:
        query = urllib.parse.urlencode({"format": format})
        request = urllib.request.Request(
            self.server_url + "/v1/audit/export?" + query,
            headers={
                **({"authorization": f"Bearer {self.api_key}"} if self.api_key else {})
            },
        )
        with urllib.request.urlopen(request, timeout=30) as response:
            return response.read().decode()
