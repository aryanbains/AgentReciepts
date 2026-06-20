import json
import os

from agent_receipts import AgentReceipts

sdk = AgentReceipts(
    agent_id="shared-agent",
    agent_name="Shared Agent",
    private_key=os.environ["AGENT_PRIVATE_KEY"],
    server_url=os.environ["AGENT_RECEIPTS_URL"],
    api_key=os.environ["AGENT_RECEIPTS_API_KEY"],
)

receipt = sdk.log(
    action="API_CALL",
    resource="inventory.api",
    session_id="interop",
    input={"sku": "sku-1"},
    output={"available": True},
)
print(json.dumps(receipt))
