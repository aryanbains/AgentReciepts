import json
from pathlib import Path

from agent_receipts import (
    canonicalize,
    public_key_from_private,
    sign_receipt,
    verify_chain,
    verify_receipt,
)

GOLDEN = json.loads(
    (Path(__file__).parents[3] / "spec" / "golden-receipt.json").read_text()
)


def test_cross_language_golden_file():
    assert canonicalize(GOLDEN["unsigned"]) == GOLDEN["expectedCanonical"]
    assert public_key_from_private(GOLDEN["privateKey"]) == GOLDEN["publicKey"]
    receipt = sign_receipt(GOLDEN["unsigned"], GOLDEN["privateKey"])
    assert receipt["hash"] == GOLDEN["expectedHash"]
    assert receipt["signature"] == GOLDEN["expectedSignature"]
    assert verify_receipt(receipt, GOLDEN["publicKey"]) == (True, None)
    assert canonicalize({"present": None}) == '{"present":null}'


def test_mutation_and_chain_detection():
    first = sign_receipt(GOLDEN["unsigned"], GOLDEN["privateKey"])
    second_unsigned = {
        **GOLDEN["unsigned"],
        "id": "018f0f4e-7b5f-7b56-8c79-4fefdeadc002",
        "chainIndex": 1,
        "prevHash": first["hash"],
    }
    second = sign_receipt(second_unsigned, GOLDEN["privateKey"])
    valid = verify_chain([first, second], {"support-agent": GOLDEN["publicKey"]})
    assert valid["valid"] is True
    first["resource"] = "users_pii.table"
    broken = verify_chain([first, second], {"support-agent": GOLDEN["publicKey"]})
    assert broken["valid"] is False
    assert broken["brokenAt"]["reason"] == "INVALID_HASH"
