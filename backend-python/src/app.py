# backend-python/src/app.py
from fastapi import FastAPI
from pydantic import BaseModel
from typing import Optional
import json
import os

app = FastAPI()

class ProcessRequest(BaseModel):
    project_id: str
    ui_tree_path: Optional[str] = None
    styles_path: Optional[str] = None

@app.get("/")
def home():
    return {"message": "Python agent running"}

@app.post("/process")
def process(req: ProcessRequest):
    # For now: read the ui_tree.json if provided and return a mocked figma + tokens + components
    response = {"project_id": req.project_id, "status": "ok", "notes": []}
    if req.ui_tree_path and os.path.exists(req.ui_tree_path):
        try:
            with open(req.ui_tree_path, "r", encoding="utf-8") as fh:
                ui = json.load(fh)
            response["notes"].append(f"ui_tree_nodes={len(ui.get('components', []))}")
        except Exception as e:
            response["notes"].append(f"ui_tree_read_error:{str(e)}")
    else:
        response["notes"].append("no ui_tree")

    # mock outputs
    mocked = {
        "figma_json_path": f"/tmp/{req.project_id}-figma.json",
        "design_tokens": {
            "colors": {"primary": "#3b82f6", "bg": "#ffffff"},
            "fontSizes": ["12px", "14px", "16px", "20px"]
        },
        "components_suggestions": [
            {"name": "Button", "usageCount": 10},
            {"name": "Card", "usageCount": 4}
        ]
    }
    response["result"] = mocked
    return response

