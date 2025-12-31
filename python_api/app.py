from fastapi import FastAPI
from pydantic import BaseModel
from typing import List, Optional, Union

# Local NLP utilities without external APIs
# We keep everything lightweight and offline.

import re
import math
import nltk
from nltk.sentiment import SentimentIntensityAnalyzer as NltkVader

app = FastAPI(title="Local NLP API", version="0.1.0")


@app.get("/")
def read_root():
    return {"status": "OK", "message": "Local NLP API is running"}


class AnalyzeItem(BaseModel):
    text: Union[str, List[str]]
    categories: List[str]
    return_magnitude: Optional[bool] = True


class ClauseResult(BaseModel):
    text: str
    sentiment: float
    magnitude: Optional[float] = None
    category: Optional[Union[str, None]] = None


# Basic sentiment lexicons (very small, extendable). Values in [-1, 1]
EN_LEXICON = {
    "good": 0.7, "great": 0.9, "excellent": 1.0, "amazing": 1.0, "awesome": 0.95,
    "bad": -0.7, "terrible": -0.95, "awful": -1.0, "poor": -0.6, "horrible": -0.95,
    "love": 0.8, "like": 0.4, "hate": -0.9, "dislike": -0.6, "fast": 0.3,
    "slow": -0.4, "cheap": 0.3, "expensive": -0.4, "broken": -0.8, "buggy": -0.7,
    "helpful": 0.6, "rude": -0.8, "friendly": 0.6, "late": -0.5, "on-time": 0.4,
}

DE_LEXICON = {
    "gut": 0.7, "großartig": 0.9, "grossartig": 0.9, "ausgezeichnet": 1.0, "toll": 0.8,
    "schlecht": -0.7, "katastrophal": -0.9, "furchtbar": -0.95, "grauenhaft": -1.0,
    "liebe": 0.8, "mag": 0.4, "hasse": -0.9, "kaputt": -0.8, "langsam": -0.4,
    "schnell": 0.4, "billig": 0.3, "teuer": -0.4, "hilfreich": 0.6, "unhöflich": -0.8,
    "freundlich": 0.6, "verspätet": -0.5, "pünktlich": 0.4,
}

NEGATIONS_EN = {"not", "no", "never", "n't"}
NEGATIONS_DE = {"nicht", "kein", "nie", "keine", "keinen", "keinem", "keiner"}

CONTRAST_TOKENS = {"but", "however", "though", "although", "aber", "jedoch"}


def normalize(text: str) -> str:
    return re.sub(r"\s+", " ", text.strip())


def split_sentences(text: str) -> List[str]:
    parts = re.split(r"(?<=[.!?])\s+|\n+", text)
    return [normalize(p) for p in parts if p and normalize(p)]


def split_clauses(sentence: str) -> List[str]:
    # Split by contrastive conjunctions to isolate opposing sentiments
    tokens = re.split(r"\s+(aber|jedoch|but|however|although|though)\s+", sentence, flags=re.IGNORECASE)
    clauses: List[str] = []
    buf = []
    for t in tokens:
        if re.fullmatch(r"aber|jedoch|but|however|although|though", t, flags=re.IGNORECASE):
            if buf:
                clauses.append(normalize(" ".join(buf)))
                buf = []
        else:
            buf.append(t)
    if buf:
        clauses.append(normalize(" ".join(buf)))
    return [c for c in clauses if c]


def detect_language(text: str) -> str:
    t = text.lower()
    de_hits = sum(w in t for w in ["der", "die", "das", "und", "nicht", "aber"])
    en_hits = sum(w in t for w in ["the", "and", "not", "but", "however"])
    return "de" if de_hits >= en_hits else "en"


def tokenize(text: str) -> List[str]:
    return re.findall(r"[\wäöüÄÖÜß'-]+", text.lower())


def sentiment_score(text: str) -> float:
    lang = detect_language(text)
    # Ensure NLTK VADER lexicon is available
    try:
        nltk.data.find('sentiment/vader_lexicon.zip')
    except LookupError:
        try:
            nltk.download('vader_lexicon', quiet=True)
        except Exception:
            pass

    vader_score = 0.0
    try:
        vader = NltkVader()
        vader_score = float(vader.polarity_scores(text)["compound"])  # [-1, 1]
    except Exception:
        vader_score = 0.0

    if lang == "en":
        return vader_score

    # For German, blend our DE lexicon with VADER (which sometimes helps with punctuation/emphasis)
    lex = DE_LEXICON
    negations = NEGATIONS_DE
    words = tokenize(text)
    lex_score = 0.0
    hits = 0
    flip = 1
    for w in words:
        if w in negations:
            flip *= -1
            continue
        if w in lex:
            lex_score += flip * lex[w]
            hits += 1
            flip = 1
    if hits > 0:
        lex_score = max(-1.0, min(1.0, lex_score / max(1, hits)))
    else:
        lex_score = 0.0

    # Weighted blend: rely more on DE lexicon, lightly incorporate VADER
    blended = 0.8 * lex_score + 0.2 * vader_score
    return float(max(-1.0, min(1.0, blended)))


def sentiment_magnitude(text: str) -> float:
    # Simple magnitude: sqrt of sum of squared lexicon hits
    lang = detect_language(text)
    lex = DE_LEXICON if lang == "de" else EN_LEXICON
    words = tokenize(text)
    s = sum(abs(lex[w]) for w in words if w in lex)
    return float(round(min(1.0, math.tanh(s)), 4))


def vectorize(texts: List[str]) -> List[dict]:
    # Tiny TF-like counts with log-scale, no external deps
    vocab = {}
    docs_tokens = [tokenize(t) for t in texts]
    for tokens in docs_tokens:
        for w in tokens:
            vocab[w] = vocab.get(w, 0) + 1
    vectors = []
    for tokens in docs_tokens:
        vec = {}
        for w in tokens:
            vec[w] = vec.get(w, 0) + 1
        # log scaling
        for w in vec:
            vec[w] = 1.0 + math.log(vec[w])
        vectors.append(vec)
    return vectors


def cosine_sim(v1: dict, v2: dict) -> float:
    if not v1 or not v2:
        return 0.0
    dot = 0.0
    for k, a in v1.items():
        b = v2.get(k)
        if b is not None:
            dot += a * b
    n1 = math.sqrt(sum(a * a for a in v1.values()))
    n2 = math.sqrt(sum(b * b for b in v2.values()))
    if n1 == 0 or n2 == 0:
        return 0.0
    return float(dot / (n1 * n2))


def categorize(text: str, categories: List[str]) -> Optional[str]:
    if not categories:
        return None

    # Keyword-based mapping (DE/EN) → target categories (use lower-case)
    keyword_to_category = {
        # delivery
        'versand': 'delivery', 'lieferung': 'delivery', 'lieferzeit': 'delivery', 'shipping': 'delivery', 'delivery': 'delivery',
        # quality
        'qualität': 'quality', 'qualitaet': 'quality', 'quality': 'quality', 'verarbeitung': 'quality',
        # product
        'produkt': 'product', 'product': 'product', 'ware': 'product', 'artikel': 'product',
        # price
        'preis': 'price', 'price': 'price', 'teuer': 'price', 'billig': 'price', 'cheap': 'price', 'expensive': 'price',
        # service / support
        'service': 'service', 'support': 'support', 'kundendienst': 'service', 'kundenservice': 'service', 'hilfe': 'support'
    }

    text_l = text.lower()
    detected_by_keywords: List[str] = []
    for kw, cat in keyword_to_category.items():
        if re.search(rf"\b{re.escape(kw)}\b", text_l):
            if cat in categories:
                detected_by_keywords.append(cat)

    if detected_by_keywords:
        # Prefer the first detected keyword category
        return detected_by_keywords[0]

    # Fallback: vector similarity
    items = [text] + categories
    vecs = vectorize(items)
    text_vec = vecs[0]
    best = None
    best_sim = 0.0
    for label, vec in zip(categories, vecs[1:]):
        sim = cosine_sim(text_vec, vec)
        if sim > best_sim:
            best_sim = sim
            best = label
    # Lower threshold to be a bit more permissive
    return best if best_sim >= 0.1 else None


@app.post("/analyze", response_model=List[ClauseResult])
def analyze(payload: AnalyzeItem):
    input_texts: List[str]
    if isinstance(payload.text, list):
        input_texts = [t for t in payload.text if isinstance(t, str) and t.strip()]
    else:
        input_texts = [payload.text]

    results: List[ClauseResult] = []
    for t in input_texts:
        for sentence in split_sentences(t):
            clauses = split_clauses(sentence) or [sentence]
            for clause in clauses:
                s = sentiment_score(clause)
                m = sentiment_magnitude(clause) if payload.return_magnitude else None
                c = categorize(clause, payload.categories)
                results.append(ClauseResult(text=clause, sentiment=float(round(s, 4)), magnitude=m, category=c))
    return results


