import hashlib
import json
import math
from typing import Any


def canonicalize(value: Any) -> str:
    if value is None:
        return "null"
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, str):
        return json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    if isinstance(value, int):
        return str(value)
    if isinstance(value, float):
        if not math.isfinite(value):
            raise TypeError("Canonical JSON rejects non-finite numbers")
        if value == 0:
            return "0"
        return json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    if isinstance(value, (list, tuple)):
        return "[" + ",".join(canonicalize(item) for item in value) + "]"
    if isinstance(value, dict):
        pairs = (
            json.dumps(str(key), ensure_ascii=False)
            + ":"
            + canonicalize(value[key])
            for key in sorted(value)
            if value[key] is not None or key in value
        )
        return "{" + ",".join(pairs) + "}"
    raise TypeError(f"Canonical JSON cannot encode {type(value).__name__}")


def hash_value(value: Any) -> str:
    payload = canonicalize(value).encode("utf-8")
    return "sha256:" + hashlib.sha256(payload).hexdigest()
