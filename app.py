"""Flask backend: serves the web page and a small JSON API.

  GET  /api/health    -> model status
  POST /api/predict   -> {"text": "..."}  returns the predicted emotion
  GET  /api/results   -> evaluation results saved by train.py
"""
import os

from flask import Flask, jsonify, request

from config import BEST_MODEL_FILE, RESULTS_FILE
from model_service import Predictor

MAX_CHARS = 1000

app = Flask(__name__, static_folder="static", static_url_path="")
_predictor = None


def get_predictor():
    global _predictor
    if _predictor is None:
        if not BEST_MODEL_FILE.exists():
            raise FileNotFoundError("No trained model found. Run `python train.py` first.")
        _predictor = Predictor()
    return _predictor


@app.get("/")
def index():
    return app.send_static_file("index.html")


@app.get("/api/health")
def health():
    ready = BEST_MODEL_FILE.exists()
    return jsonify({"status": "ok" if ready else "model_missing", "model": get_predictor().label if ready else None})


@app.post("/api/predict")
def predict():
    payload = request.get_json(silent=True) or {}
    text = str(payload.get("text", "")).strip()
    if not text:
        return jsonify({"error": "Type a sentence first."}), 400
    if len(text) > MAX_CHARS:
        return jsonify({"error": f"Please keep the text under {MAX_CHARS} characters."}), 400
    try:
        return jsonify(get_predictor().predict(text))
    except FileNotFoundError as exc:
        return jsonify({"error": str(exc)}), 503


@app.get("/api/results")
def results():
    if not RESULTS_FILE.exists():
        return jsonify({"error": "No results yet. Run `python train.py`."}), 404
    return app.response_class(RESULTS_FILE.read_text(encoding="utf-8"), mimetype="application/json")


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    print(f"Open http://127.0.0.1:{port} in your browser")
    app.run(host="127.0.0.1", port=port, debug=False)
