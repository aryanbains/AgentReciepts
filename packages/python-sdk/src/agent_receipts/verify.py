from typing import Any

from .crypto import GENESIS_HASH, verify_receipt


def verify_chain(
    receipts: list[dict[str, Any]], public_keys: dict[str, str]
) -> dict[str, Any]:
    previous = GENESIS_HASH
    for position, receipt in enumerate(receipts):
        if receipt["chainIndex"] != position:
            return _failure(receipts, previous, receipt, "INDEX_GAP")
        if receipt["prevHash"] != previous:
            return _failure(receipts, previous, receipt, "HASH_CHAIN_BROKEN")
        public_key = public_keys.get(receipt["agentId"])
        if public_key is None:
            return _failure(receipts, previous, receipt, "UNKNOWN_AGENT")
        valid, reason = verify_receipt(receipt, public_key)
        if not valid:
            return _failure(receipts, previous, receipt, reason or "INVALID_SIGNATURE")
        previous = receipt["hash"]
    return {"valid": True, "count": len(receipts), "headHash": previous}


def _failure(
    receipts: list[dict[str, Any]],
    previous: str,
    receipt: dict[str, Any],
    reason: str,
) -> dict[str, Any]:
    return {
        "valid": False,
        "count": len(receipts),
        "headHash": previous,
        "brokenAt": {
            "receiptId": receipt["id"],
            "chainIndex": receipt["chainIndex"],
            "reason": reason,
        },
    }
