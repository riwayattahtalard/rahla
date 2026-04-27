# Alphabet & Noorani Qaida Learning System

## 🏗️ Overview
The Alphabet module is a comprehensive learning system designed to take users from basic Arabic character recognition to advanced Tajweed pronunciation. It leverages native mobile capabilities for speech recognition and a robust Go-based backend for progress tracking.

## 🎙️ Speech Recognition Engine (ASR)
The system uses `expo-speech-recognition` to provide real-time feedback on pronunciation.

### 🧠 Pronunciation Evaluation (`arabicSimilarity.js`)
Instead of a simple string match, we use a lenient evaluation algorithm to handle the nuances of ASR:
1. **Normalization**: Strips all *Tashkeel* (harakat), honorifics, and whitespace from both the expected and transcribed text.
2. **Levenshtein Distance**: Calculates the edit distance between normalized strings.
3. **Similarity Score**: `1 - (Distance / MaxLength)`.
4. **Correctness Threshold**: Set to **0.75**. This allows for minor ASR inaccuracies while ensuring the core sound is correct.

## 🧩 Exercise Types
1. **Multiple Choice**: Visual character recognition.
2. **Speaking**: Real-time pronunciation testing using the ASR engine.
3. **Matching**: Randomized dual-column pairing of characters to names.

## 🛠️ Data & Audio
- **Self-Hosted**: All 28 character audio files are hosted locally on the backend server at `/static/audio/alphabet/`.
- **Database Schema**:
    - `alphabet_lessons`: Defines the curriculum structure.
    - `alphabet_exercises`: Stores question data, options (JSONB), and expected text.
    - `user_exercise_progress`: Tracks every attempt for analytics.
    - `user_lesson_status`: Aggregates progress to show lesson completion (0-100%).

## 🛠️ Management & CRUD
The system is managed through a premium administrative portal that supports full lifecycle management of the curriculum:
1. **Lesson Orchestration**: Admins can create new character focus lessons, set difficulty tiers, and organize the learning path.
2. **Exercise Sequence Manager**: Every lesson can have an infinite sequence of tasks. Admins can link new Recognition, Writing, or Speaking exercises to any lesson.
3. **Real-Time Synchronization**: Changes made in the admin portal are instantly reflected in the mobile application via the centralized backend API.

---
*Technical Specification by Antigravity AI*
