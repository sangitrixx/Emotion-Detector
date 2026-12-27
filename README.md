# Emotion Reader: emotion detection in text using machine learning

CORE-111 mini project, University of Nepal. Classifies an English sentence as **happy, sad, angry or neutral**.
Team: Bhanubhakta Banjade, Bipin Timalsina, Sangit Regmi (Section A).

## Quick start on macOS

1. Install Python 3 if needed from https://www.python.org/downloads/ (or `brew install python`).
2. Unzip the folder. Open **Terminal**, type `cd ` (with a space), drag the folder into the window and press Enter.
3. Run these once, in order:
   ```bash
   chmod +x start_mac.command
   ./start_mac.command
   ```
   The script creates a virtual environment, installs the packages, starts the server and opens http://127.0.0.1:8000 in your browser. Later you can start it by double-clicking `start_mac.command` in Finder (if macOS blocks it, right-click, choose Open, then confirm).
4. Press Ctrl+C in the Terminal window to stop the server.

Manual alternative: `python3 -m venv venv && source venv/bin/activate && pip install -r requirements.txt && python run.py`.
Port 5000 is avoided on purpose because macOS uses it for AirPlay; the app runs on port 8000.

## Run it on your computer (Windows or Linux)

You need Python 3.9 or newer and an internet connection for the first run, only to install the packages. The NLTK word lists and the GoEmotions data are already included, so nothing else is downloaded.

```bash
# 1. open a terminal in this folder, then create an environment
python -m venv venv
venv\Scripts\activate          # Windows
source venv/bin/activate       # macOS / Linux

# 2. install the packages
pip install -r requirements.txt

# 3. start everything
python run.py
```

Open **http://127.0.0.1:8000** in a browser. A trained model is already included, so the page opens at once.
Use `python run.py --retrain` to train again from scratch (about one minute on a laptop), or `python train.py` to train without starting the server.
If port 8000 is busy, run `set PORT=8010` (Windows) or `export PORT=8010` (macOS/Linux) first.

Optional Streamlit demo, as named in the proposal: `streamlit run streamlit_app.py`.

## What is in the folder

| File | Purpose | Proposal section |
|---|---|---|
| `config.py` | paths, class names, mapping of 27 GoEmotions labels to four classes | IV-A |
| `data_prep.py` | downloads GoEmotions and builds the four-class splits | IV-A |
| `preprocessing.py` | lower-casing, contractions, tokenising, stop words (negations kept), lemmatising | IV-B |
| `train.py` | BoW and TF-IDF features, three classifiers, tuning, metrics, confusion matrix, figures | IV-C to IV-E, V |
| `lexicon.py` | word-lexicon baseline | IV-D |
| `model_service.py` | loads the model, predicts, scores each word's influence | |
| `app.py` | Flask backend and JSON API | IV-F |
| `static/` | web interface (`index.html`, `style.css`, `app.js`) | IV-F |
| `streamlit_app.py` | optional Streamlit demo | IV-F |
| `data/` | GoEmotions files and `custom_test_set.csv` (50 own sentences) | IV-A |
| `models/` | `best_model.joblib` and `results.json` (the numbers shown on the Model results page) | V |
| `outputs/` | `confusion_matrix.png`, `model_comparison.png`, `test_errors.csv` for the report | V |

API: `GET /api/health`, `POST /api/predict` with `{"text": "..."}`, `GET /api/results`.

## Points to check before you submit

1. **Dataset size.** The official GoEmotions split files hold 54,263 comments (43,410 train, 5,426 validation, 5,427 test). The figure of 58,009 in the proposal is the size of the raw release. Table I of the proposal should say which one you mean.
2. **Label mapping.** `config.py` extends the grouping in the proposal (for example admiration, excitement, optimism, pride and relief count as happy; remorse as sad; disgust as angry). A comment is kept only when all its labels fall into the same class. Change `LABEL_MAP` if your report states a different grouping, then run `python train.py`.
3. **Lexicon baseline.** The NRC Emotion Lexicon cannot be bundled. Until you place `NRC-Emotion-Lexicon-Wordlevel-v0.92.txt` in `data/`, the baseline uses a small built-in word list, and the report should say so.
4. **Your own 50 sentences.** `data/custom_test_set.csv` holds 50 starter sentences. Replace them with sentences your team writes, keeping the `text,label` format, so that the "written by the team" claim in the proposal is true.
5. **Selection of the best model.** The best model is chosen on validation macro-F1 and then reported once on the test split. Differences of about one point between the Linear SVM and Logistic Regression rows are small.
