# ==============================================================================
# TermaGuard.AI ML Microservice (FastAPI + Scikit-Learn + Librosa)
# ==============================================================================
FROM python:3.10-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV TZ=Asia/Kuala_Lumpur

# Install system libraries required by soundfile/librosa and curl for healthchecks
RUN apt-get update && apt-get install -y --no-install-recommends \
    libsndfile1 \
    curl \
    tzdata \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

# Copy ML service source, pre-trained model artifacts, and cached features
COPY app.py train_model.py ./
COPY models ./models
COPY data ./data

EXPOSE 5000

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD curl -fsS http://localhost:5000/health > /dev/null || exit 1

CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "5000"]
