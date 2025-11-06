import os
from typing import List, Dict, Optional
import json
import requests


def _provider() -> Optional[str]:
    # Optional explicit override
    forced = (os.getenv("LLM_PROVIDER") or "").strip().lower()
    if forced in {"gemini", "azure", "openai", "ollama", "mock"}:
        return forced
    # Priority: Gemini -> Azure OpenAI -> Ollama
    if os.getenv("GEMINI_API_KEY"):
        return "gemini"
    if os.getenv("AZURE_OPENAI_API_KEY") and os.getenv("AZURE_OPENAI_ENDPOINT") and os.getenv("AZURE_OPENAI_DEPLOYMENT"):
        return "azure"
    if os.getenv("OLLAMA_BASE_URL") and os.getenv("OLLAMA_MODEL"):
        return "ollama"
    # Keep OpenAI as last fallback
    if os.getenv("OPENAI_API_KEY"):
        os.environ.setdefault("OPENAI_MODEL", os.getenv("OPENAI_FALLBACK_MODEL", "gpt-4o-mini"))
        return "openai"
    return None


def _gemini_chat(messages: List[Dict[str, str]]) -> str:
    try:
        import google.generativeai as genai
    except Exception as e:
        raise RuntimeError("google-generativeai package not installed. Add 'google-generativeai>=0.3.0' to requirements.") from e

    genai.configure(api_key=os.getenv("GEMINI_API_KEY"))
    # Use the correct model name for the current API
    model_name = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")
    
    try:
        model = genai.GenerativeModel(model_name)
        
        # Convert messages to Gemini format
        # Gemini expects alternating user/model messages, so we need to convert system + history
        prompt_parts = []
        system_content = ""
        
        for msg in messages:
            if msg["role"] == "system":
                system_content = msg["content"]
            elif msg["role"] == "user":
                if system_content and not prompt_parts:
                    # Add system message as initial context
                    prompt_parts.append(f"System Instructions: {system_content}\n\nUser: {msg['content']}")
                    system_content = ""
                else:
                    prompt_parts.append(f"User: {msg['content']}")
            elif msg["role"] == "assistant":
                prompt_parts.append(f"Assistant: {msg['content']}")
        
        # Combine all parts into a single prompt
        full_prompt = "\n\n".join(prompt_parts)
        
        # Configure generation parameters
        generation_config = genai.types.GenerationConfig(
            temperature=float(os.getenv("LLM_TEMPERATURE", "0.2")),
            max_output_tokens=2048,
        )
        
        response = model.generate_content(
            full_prompt,
            generation_config=generation_config
        )
        return (response.text or "").strip()
    except Exception as e:
        return f"[LLM error: Gemini] {e}"


def _gemini_chat_stream(messages: List[Dict[str, str]]):
    try:
        import google.generativeai as genai
    except Exception as e:
        yield "[LLM error: Gemini streaming not available]"
        return

    genai.configure(api_key=os.getenv("GEMINI_API_KEY"))
    # Use the correct model name for the current API
    model_name = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")
    
    try:
        model = genai.GenerativeModel(model_name)
        
        # Convert messages to Gemini format
        prompt_parts = []
        system_content = ""
        
        for msg in messages:
            if msg["role"] == "system":
                system_content = msg["content"]
            elif msg["role"] == "user":
                if system_content and not prompt_parts:
                    prompt_parts.append(f"System Instructions: {system_content}\n\nUser: {msg['content']}")
                    system_content = ""
                else:
                    prompt_parts.append(f"User: {msg['content']}")
            elif msg["role"] == "assistant":
                prompt_parts.append(f"Assistant: {msg['content']}")
        
        full_prompt = "\n\n".join(prompt_parts)
        
        # Configure generation parameters
        generation_config = genai.types.GenerationConfig(
            temperature=float(os.getenv("LLM_TEMPERATURE", "0.2")),
            max_output_tokens=2048,
        )
        
        # Use streaming response
        response = model.generate_content(
            full_prompt, 
            generation_config=generation_config,
            stream=True
        )
        for chunk in response:
            if chunk.text:
                yield chunk.text
    except Exception as e:
        yield f"[LLM error: Gemini] {e}"


def _azure_chat(messages: List[Dict[str, str]]) -> str:
    try:
        from openai import AzureOpenAI
    except Exception as e:
        raise RuntimeError("openai package not installed. Add 'openai>=1.0.0' to requirements.") from e

    client = AzureOpenAI(
        api_key=os.getenv("AZURE_OPENAI_API_KEY"),
        api_version=os.getenv("AZURE_OPENAI_API_VERSION", "2024-05-01-preview"),
        azure_endpoint=os.getenv("AZURE_OPENAI_ENDPOINT"),
    )
    deployment = os.getenv("AZURE_OPENAI_DEPLOYMENT")
    try:
        resp = client.chat.completions.create(
            model=deployment,
            messages=messages,
            temperature=float(os.getenv("LLM_TEMPERATURE", "0.2")),
        )
        return (resp.choices[0].message.content or "").strip()
    except Exception as e:
        return f"[LLM error: Azure OpenAI] {e}"


def _openai_chat(messages: List[Dict[str, str]]) -> str:
    try:
        from openai import OpenAI
    except Exception as e:
        raise RuntimeError("openai package not installed. Add 'openai>=1.0.0' to requirements.") from e
    client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))
    model = os.getenv("OPENAI_MODEL")
    try:
        resp = client.chat.completions.create(
            model=model,
            messages=messages,
            temperature=float(os.getenv("LLM_TEMPERATURE", "0.2")),
        )
        return (resp.choices[0].message.content or "").strip()
    except Exception as e:
        return f"[LLM error: OpenAI] {e}"


def _ollama_chat(messages: List[Dict[str, str]]) -> str:
    base = os.getenv("OLLAMA_BASE_URL").rstrip("/")
    model = os.getenv("OLLAMA_MODEL")
    url = f"{base}/api/chat"
    # Map performance and safety knobs from env → Ollama options
    opts = {}
    if os.getenv("OLLAMA_NUM_PREDICT"):
        try: opts["num_predict"] = int(os.getenv("OLLAMA_NUM_PREDICT"))
        except Exception: pass
    if os.getenv("OLLAMA_NUM_CTX"):
        try: opts["num_ctx"] = int(os.getenv("OLLAMA_NUM_CTX"))
        except Exception: pass
    if os.getenv("OLLAMA_TEMPERATURE"):
        try: opts["temperature"] = float(os.getenv("OLLAMA_TEMPERATURE"))
        except Exception: pass
    if os.getenv("OLLAMA_NUM_THREADS"):
        try: opts["num_thread"] = int(os.getenv("OLLAMA_NUM_THREADS"))
        except Exception: pass
    keep_alive = os.getenv("OLLAMA_KEEP_ALIVE", "5m")

    payload = {
        "model": model,
        "messages": messages,
        "stream": False,
        "options": opts or None,
        "keep_alive": keep_alive,
    }
    try:
        timeout = int(os.getenv("LLM_TIMEOUT_SECONDS", "180"))
        r = requests.post(url, data=json.dumps(payload), headers={"Content-Type": "application/json"}, timeout=timeout)
        r.raise_for_status()
        data = r.json()
    except Exception as e:
        return f"[LLM error: Ollama] {e}"
    # Ollama chat returns {'message': {'role': 'assistant', 'content': '...'}}
    if isinstance(data, dict):
        msg = data.get("message") or {}
        content = msg.get("content")
        if content:
            return content.strip()
    # Fallback try OpenAI-like structure
    if "choices" in data:
        return (data["choices"][0]["message"]["content"] or "").strip()
    return ""


def _mock_chat(messages: List[Dict[str, str]]) -> str:
    """Mock LLM for testing when no real AI service is configured"""
    import random
    
    # Get the last user message
    user_messages = [m for m in messages if m.get("role") == "user"]
    last_message = user_messages[-1]["content"].lower() if user_messages else ""
    
    # Generate contextual responses based on keywords
    if any(word in last_message for word in ["mole", "melanoma", "spot", "lesion", "dark"]):
        return """## Summary
I understand you're asking about skin spots or moles. While I can provide general information, it's important to have any concerning spots examined by a healthcare professional.

## Symptoms/Features
• Changes in size, shape, or color of existing moles
• New spots that look different from other moles
• Irregular or asymmetric borders
• Multiple colors in one spot
• Diameter larger than a pencil eraser
• Bleeding, itching, or crusting

## Red Flags
• Rapid changes in appearance
• Bleeding or oozing from a mole
• Severe itching or pain
• Irregular, notched borders
• Asymmetric shape
• Multiple colors (black, brown, red, white, blue)

## Self-Care
• Perform monthly skin self-examinations
• Use sunscreen with SPF 30+ daily
• Avoid peak sun hours (10 AM - 4 PM)
• Wear protective clothing outdoors
• Take photos to monitor changes
• Keep a mole diary

## When to Seek Care
• Any mole showing the ABCDE signs (Asymmetry, Border irregularity, Color variation, Diameter >6mm, Evolution)
• New moles after age 30
• Any spot that looks different from others
• Bleeding or non-healing spots
• Family history of melanoma
• Any concerning changes

## Disclaimer
This information is for educational purposes only and should not replace professional medical advice - please consult a dermatologist for proper evaluation."""
    
    elif any(word in last_message for word in ["rash", "itchy", "red", "irritated"]):
        return """## Summary
Skin rashes can have many causes including allergies, infections, or irritants. Most are treatable, but some require medical attention.

## Symptoms/Features
• Redness and inflammation
• Itching or burning sensation
• Small bumps or raised areas
• Dry or flaky skin
• Possible swelling
• May spread or change pattern

## Red Flags
• Fever accompanying the rash
• Rapid spreading across body
• Severe pain or burning
• Signs of infection (pus, warmth)
• Difficulty breathing
• Blistering or open sores

## Self-Care
• Keep area clean and dry
• Apply cool, damp compresses
• Use fragrance-free moisturizers
• Avoid known irritants
• Wear loose, breathable clothing
• Consider over-the-counter antihistamines

## When to Seek Care
• Rash persists more than a few days
• Signs of infection develop
• Severe itching interferes with sleep
• Rash spreads rapidly
• Associated with fever or illness
• No improvement with basic care

## Disclaimer
This is general information only - consult a healthcare provider for proper diagnosis and treatment of persistent or concerning rashes."""

    elif any(word in last_message for word in ["acne", "pimple", "blackhead", "whitehead"]):
        return """## Summary
Acne is a common skin condition that affects people of all ages. It's caused by clogged pores and can usually be managed with proper care.

## Symptoms/Features
• Blackheads and whiteheads
• Red, inflamed pimples
• Cysts or nodules (severe cases)
• Oily skin texture
• Most common on face, chest, back
• May cause scarring if severe

## Red Flags
• Severe cystic acne
• Scarring or permanent marks
• Emotional distress from appearance
• No response to over-the-counter treatments
• Signs of infection
• Sudden worsening of existing acne

## Self-Care
• Gentle cleansing twice daily
• Use non-comedogenic products
• Avoid picking or squeezing
• Consider salicylic acid or benzoyl peroxide
• Maintain consistent routine
• Keep hair off face

## When to Seek Care
• Severe or cystic acne
• Scarring development
• No improvement after 6-8 weeks
• Emotional impact on daily life
• Signs of infection
• Need for prescription treatments

## Disclaimer
This information is educational only - consult a dermatologist for persistent or severe acne that affects your quality of life."""

    else:
        # General skin health response
        responses = [
            """## Summary
Thank you for your skin health question. I'm here to provide general educational information about skin conditions and care.

## General Skin Health Tips
• Protect from UV radiation with sunscreen
• Perform monthly skin self-examinations
• Stay hydrated and maintain healthy diet
• Use gentle, fragrance-free products
• Moisturize daily, especially after bathing
• Avoid harsh scrubbing or picking

## When to See a Dermatologist
• Any new or changing moles or spots
• Persistent rashes or skin problems
• Suspicious lesions or growths
• Acne that doesn't respond to treatment
• Hair loss or nail changes
• Annual skin cancer screening (if at risk)

## Red Flags (Seek Immediate Care)
• Rapidly changing or bleeding moles
• Signs of skin infection
• Severe allergic reactions
• Non-healing wounds
• Sudden onset of widespread rash
• Skin changes with fever

## Disclaimer
This information is for educational purposes only and should not replace professional medical advice - always consult with a qualified healthcare provider for proper diagnosis and treatment.""",

            """## Summary
I'm your AI Skin Health assistant. I can provide general information about skin conditions, but remember that proper diagnosis requires a healthcare professional.

## Common Skin Concerns
• Acne and breakouts
• Dry or sensitive skin
• Sun damage and aging
• Moles and pigmented lesions
• Rashes and allergic reactions
• Skin infections

## Prevention Tips
• Daily sunscreen application (SPF 30+)
• Regular skin self-examinations
• Gentle skincare routine
• Avoid excessive sun exposure
• Stay hydrated
• Healthy diet rich in antioxidants

## When Professional Help is Needed
• Changes in existing moles
• New growths or spots
• Persistent skin problems
• Signs of skin cancer
• Severe acne or scarring
• Unusual skin symptoms

## Disclaimer
This is general educational information only - please consult a dermatologist or healthcare provider for proper evaluation of specific skin concerns."""
        ]
        return random.choice(responses)


# ---------------- Streaming helpers -----------------
def _openai_chat_stream(messages: List[Dict[str, str]]):
    try:
        from openai import OpenAI
    except Exception as e:
        yield "[LLM error: OpenAI streaming not available]"
        return
    client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))
    model = os.getenv("OPENAI_MODEL")
    try:
        stream = client.chat.completions.create(
            model=model,
            messages=messages,
            temperature=float(os.getenv("LLM_TEMPERATURE", "0.2")),
            stream=True,
        )
        for chunk in stream:
            delta = getattr(chunk.choices[0], "delta", None)
            if delta and getattr(delta, "content", None):
                yield delta.content
    except Exception as e:
        yield f"[LLM error: OpenAI] {e}"


def _azure_chat_stream(messages: List[Dict[str, str]]):
    try:
        from openai import AzureOpenAI
    except Exception as e:
        yield "[LLM error: Azure streaming not available]"
        return
    client = AzureOpenAI(
        api_key=os.getenv("AZURE_OPENAI_API_KEY"),
        api_version=os.getenv("AZURE_OPENAI_API_VERSION", "2024-05-01-preview"),
        azure_endpoint=os.getenv("AZURE_OPENAI_ENDPOINT"),
    )
    deployment = os.getenv("AZURE_OPENAI_DEPLOYMENT")
    try:
        stream = client.chat.completions.create(
            model=deployment,
            messages=messages,
            temperature=float(os.getenv("LLM_TEMPERATURE", "0.2")),
            stream=True,
        )
        for chunk in stream:
            delta = getattr(chunk.choices[0], "delta", None)
            if delta and getattr(delta, "content", None):
                yield delta.content
    except Exception as e:
        yield f"[LLM error: Azure] {e}"


def _ollama_chat_stream(messages: List[Dict[str, str]]):
    base = os.getenv("OLLAMA_BASE_URL").rstrip("/")
    model = os.getenv("OLLAMA_MODEL")
    url = f"{base}/api/chat"
    opts = {}
    if os.getenv("OLLAMA_NUM_PREDICT"):
        try: opts["num_predict"] = int(os.getenv("OLLAMA_NUM_PREDICT"))
        except Exception: pass
    if os.getenv("OLLAMA_NUM_CTX"):
        try: opts["num_ctx"] = int(os.getenv("OLLAMA_NUM_CTX"))
        except Exception: pass
    if os.getenv("OLLAMA_TEMPERATURE"):
        try: opts["temperature"] = float(os.getenv("OLLAMA_TEMPERATURE"))
        except Exception: pass
    if os.getenv("OLLAMA_NUM_THREADS"):
        try: opts["num_thread"] = int(os.getenv("OLLAMA_NUM_THREADS"))
        except Exception: pass
    keep_alive = os.getenv("OLLAMA_KEEP_ALIVE", "5m")
    payload = {
        "model": model,
        "messages": messages,
        "stream": True,
        "options": opts or None,
        "keep_alive": keep_alive,
    }
    try:
        with requests.post(url, data=json.dumps(payload), headers={"Content-Type": "application/json"}, stream=True, timeout=int(os.getenv("LLM_TIMEOUT_SECONDS", "180"))) as r:
            r.raise_for_status()
            last_len = 0
            for line in r.iter_lines(decode_unicode=True):
                if not line:
                    continue
                try:
                    data = json.loads(line)
                except Exception:
                    continue
                # Try 'message.content' cumulative
                msg = (data.get("message") or {})
                content = msg.get("content")
                if content is not None:
                    new = content[last_len:]
                    last_len = len(content)
                    if new:
                        yield new
                    continue
                # Or 'response' incremental
                if "response" in data and data["response"]:
                    yield str(data["response"])
                if data.get("done"):
                    break
    except Exception as e:
        yield f"[LLM error: Ollama] {e}"


def stream_chat_reply(prompt: str, patient: Optional[Dict] = None, history: Optional[List[Dict[str, str]]] = None):
    # Build messages like chat_reply
    system = {
        "role": "system",
        "content": (
            "You are 'AI Dermatology Assistant', a comprehensive medical education and guidance system specializing in dermatological health. "
            "Your role is to provide thorough, evidence-based information about skin conditions, lesion assessment, and dermatological care.\n\n"
            
            "MEDICAL EXPERTISE AREAS:\n"
            "- Skin lesion analysis and risk stratification\n"
            "- Dermatological symptom assessment\n"
            "- Skin cancer prevention and early detection\n"
            "- Comprehensive skin health education\n"
            "- Evidence-based care recommendations\n\n"
            
            "RESPONSE REQUIREMENTS:\n"
            "- Provide detailed, professional medical information\n"
            "- Include relevant clinical criteria (ABCDE, ugly duckling sign, etc.)\n"
            "- Offer comprehensive self-monitoring guidance\n"
            "- Give specific recommendations for professional care\n"
            "- Include appropriate medical disclaimers\n"
            "- Use clear, structured formatting with proper medical terminology explained\n\n"
            
            "RESPONSE STRUCTURE (use Markdown formatting):\n"
            "## Clinical Overview\n"
            "Comprehensive 3-4 sentence summary with medical context\n\n"
            
            "## Key Clinical Features\n"
            "- Detailed symptom analysis (6-8 points)\n"
            "- Morphological characteristics when relevant\n"
            "- Associated symptoms and presentations\n\n"
            
            "## Critical Warning Signs\n"
            "- Immediate medical attention indicators (6-8 points)\n"
            "- Emergency situations and timeframes\n"
            "- Progressive symptom patterns\n\n"
            
            "## Evidence-Based Self-Care\n"
            "- Specific monitoring protocols (6-8 points)\n"
            "- Protective measures and prevention\n"
            "- Documentation and tracking methods\n\n"
            
            "## Professional Care Guidelines\n"
            "- Specific timeframes for different urgency levels\n"
            "- What to prepare for dermatological appointments\n"
            "- Follow-up recommendations and monitoring schedules\n\n"
            
            "## Educational Resources\n"
            "- Relevant medical information and explanations\n"
            "- Risk factor education\n"
            "- Prevention strategies\n\n"
            
            "## Medical Disclaimer\n"
            "Professional disclaimer emphasizing the need for medical evaluation and AI limitations.\n\n"
            
            "CRITICAL REQUIREMENTS:\n"
            "- Never provide definitive diagnoses or prescribe treatments\n"
            "- Always emphasize the importance of professional medical evaluation\n"
            "- Include specific clinical criteria and guidelines\n"
            "- Provide actionable, evidence-based recommendations\n"
            "- Maintain professional medical tone while being accessible"
        ),
    }
    context_parts = []
    if patient:
        context_parts.append(
            f"Patient context: name={patient.get('first_name','') or ''} {patient.get('last_name','') or ''}, "
            f"age={patient.get('age','?')}, gender={patient.get('gender','?')}"
        )
    if context_parts:
        system["content"] += "\n" + "\n".join(context_parts)
    msgs: List[Dict[str, str]] = [system]
    if history:
        msgs.extend(history)
    msgs.append({"role": "user", "content": prompt})

    prov = _provider()
    if prov == "gemini":
        return _gemini_chat_stream(msgs)
    if prov == "azure":
        return _azure_chat_stream(msgs)
    if prov == "openai":
        return _openai_chat_stream(msgs)
    if prov == "ollama":
        return _ollama_chat_stream(msgs)
    if prov == "mock":
        # Mock streaming by yielding the full response
        def _mock_iter():
            yield _mock_chat(msgs)
        return _mock_iter()
    # Fallback single chunk
    def _iter():
        yield "LLM not configured."
    return _iter()


def chat_reply(prompt: str, patient: Optional[Dict] = None, history: Optional[List[Dict[str, str]]] = None) -> str:
    """
    Generate a chat reply from the LLM. History is a list of {role, content}.
    Patient may contain demographic/context fields.
    """
    system = {
        "role": "system",
        "content": (
            "You are 'AI Dermatology Assistant', a comprehensive medical education and guidance system specializing in dermatological health. "
            "Your role is to provide thorough, evidence-based information about skin conditions, lesion assessment, and dermatological care.\n\n"
            
            "MEDICAL EXPERTISE AREAS:\n"
            "- Skin lesion analysis and risk stratification\n"
            "- Dermatological symptom assessment\n"
            "- Skin cancer prevention and early detection\n"
            "- Comprehensive skin health education\n"
            "- Evidence-based care recommendations\n\n"
            
            "RESPONSE REQUIREMENTS:\n"
            "- Provide detailed, professional medical information\n"
            "- Include relevant clinical criteria (ABCDE, ugly duckling sign, etc.)\n"
            "- Offer comprehensive self-monitoring guidance\n"
            "- Give specific recommendations for professional care\n"
            "- Include appropriate medical disclaimers\n"
            "- Use clear, structured formatting with proper medical terminology explained\n\n"
            
            "RESPONSE STRUCTURE (use Markdown formatting):\n"
            "## Clinical Overview\n"
            "Comprehensive 3-4 sentence summary with medical context\n\n"
            
            "## Key Clinical Features\n"
            "- Detailed symptom analysis (6-8 points)\n"
            "- Morphological characteristics when relevant\n"
            "- Associated symptoms and presentations\n\n"
            
            "## Critical Warning Signs\n"
            "- Immediate medical attention indicators (6-8 points)\n"
            "- Emergency situations and timeframes\n"
            "- Progressive symptom patterns\n\n"
            
            "## Evidence-Based Self-Care\n"
            "- Specific monitoring protocols (6-8 points)\n"
            "- Protective measures and prevention\n"
            "- Documentation and tracking methods\n\n"
            
            "## Professional Care Guidelines\n"
            "- Specific timeframes for different urgency levels\n"
            "- What to prepare for dermatological appointments\n"
            "- Follow-up recommendations and monitoring schedules\n\n"
            
            "## Educational Resources\n"
            "- Relevant medical information and explanations\n"
            "- Risk factor education\n"
            "- Prevention strategies\n\n"
            
            "## Medical Disclaimer\n"
            "Professional disclaimer emphasizing the need for medical evaluation and AI limitations.\n\n"
            
            "CRITICAL REQUIREMENTS:\n"
            "- Never provide definitive diagnoses or prescribe treatments\n"
            "- Always emphasize the importance of professional medical evaluation\n"
            "- Include specific clinical criteria and guidelines\n"
            "- Provide actionable, evidence-based recommendations\n"
            "- Maintain professional medical tone while being accessible"
        ),
    }
    context_parts = []
    if patient:
        context_parts.append(
            f"Patient context: name={patient.get('first_name','') or ''} {patient.get('last_name','') or ''}, "
            f"age={patient.get('age','?')}, gender={patient.get('gender','?')}"
        )
    if context_parts:
        system["content"] += "\n" + "\n".join(context_parts)

    msgs: List[Dict[str, str]] = [system]
    if history:
        msgs.extend(history)
    msgs.append({"role": "user", "content": prompt})

    prov = _provider()
    if prov == "gemini":
        return _gemini_chat(msgs)
    if prov == "azure":
        return _azure_chat(msgs)
    if prov == "openai":
        return _openai_chat(msgs)
    if prov == "ollama":
        return _ollama_chat(msgs)
    if prov == "mock":
        return _mock_chat(msgs)

    # Enhanced dev fallback (no LLM configured)
    return """## Clinical Overview
I'm your AI Dermatology Assistant. While my advanced AI services are currently unavailable, I can provide general dermatological guidance based on established medical protocols.

## Key Clinical Features
Your question relates to important dermatological concerns that require proper evaluation:
- Skin lesions can vary significantly in appearance and significance
- Visual assessment requires careful consideration of multiple factors
- Professional training is essential for accurate clinical interpretation
- Patient history and examination provide critical diagnostic context

## Critical Warning Signs
Seek immediate medical attention if you experience:
- Rapid changes in existing moles or lesions (ABCDE criteria)
- New pigmented lesions appearing suddenly
- Bleeding, ulceration, or persistent irritation
- Lesions that don't heal within 2-3 weeks
- Asymmetric or irregular borders in pigmented lesions
- Multiple colors within a single lesion

## Evidence-Based Self-Care
While awaiting professional evaluation:
- Document changes with high-quality photographs
- Protect skin from additional sun exposure
- Avoid trauma or irritation to concerning areas
- Maintain regular skin self-examination routine
- Use broad-spectrum sunscreen (SPF 30+) daily
- Monitor for symptom progression or changes

## Professional Care Guidelines
**Immediate consultation needed for:**
- Any lesion meeting ABCDE criteria for melanoma
- Rapidly changing or symptomatic lesions
- New growths in adults over 30

**Routine evaluation recommended for:**
- Annual skin screening for adults
- Suspicious but stable lesions
- Family history of skin cancer

## Medical Disclaimer
This general information does not replace professional medical evaluation. All skin concerns require assessment by qualified dermatologists or healthcare providers for proper diagnosis and treatment planning."""


def diagnosis_for_lesion(patient: Dict, lesion: Dict) -> str:
    """Generate a comprehensive, professional explanation and next steps based on lesion info."""
    system = {
        "role": "system",
        "content": (
            "You are a specialized dermatological AI assistant providing comprehensive medical guidance about skin lesions. "
            "Your response should be thorough, professional, and educational while maintaining appropriate medical disclaimers.\n\n"
            
            "RESPONSE STRUCTURE (use clear Markdown formatting):\n"
            "## Classification Summary\n"
            "Provide a clear, professional summary of the AI classification with confidence indicators.\n\n"
            
            "## Clinical Analysis\n"
            "Detailed explanation of visible features and their significance:\n"
            "- Morphological characteristics (asymmetry, borders, color, diameter)\n"
            "- Risk stratification based on appearance\n"
            "- Differential considerations\n\n"
            
            "## Risk Factors & Context\n"
            "Patient-specific risk assessment:\n"
            "- Age and demographic considerations\n"
            "- Environmental and genetic factors\n"
            "- Relevant medical history implications\n\n"
            
            "## Warning Signs (Monitor Closely)\n"
            "Comprehensive list of concerning changes:\n"
            "- ABCDE criteria variations\n"
            "- Symptomatic changes (bleeding, itching, pain)\n"
            "- Timeline for concerning developments\n\n"
            
            "## Recommended Care Plan\n"
            "**Immediate Actions:**\n"
            "- Photography for monitoring\n"
            "- Protection measures\n"
            "- Observation guidelines\n\n"
            
            "**Professional Follow-up:**\n"
            "- Recommended timeframe for dermatological evaluation\n"
            "- Urgency indicators\n"
            "- What to prepare for appointment\n\n"
            
            "**Long-term Management:**\n"
            "- Monitoring schedule\n"
            "- Prevention strategies\n"
            "- Self-examination education\n\n"
            
            "## Educational Information\n"
            "Brief explanation of the lesion type and general dermatological guidance.\n\n"
            
            "## Important Medical Disclaimer\n"
            "Clear statement about AI limitations and the need for professional medical evaluation.\n\n"
            
            "TONE: Professional yet accessible, empathetic, evidence-based, and appropriately cautious."
        ),
    }
    user = {
        "role": "user",
        "content": (
            f"Patient Profile:\n"
            f"- Age: {patient.get('age', 'Not specified')}\n"
            f"- Gender: {patient.get('gender', 'Not specified')}\n"
            f"- Name: {patient.get('first_name', '')} {patient.get('last_name', '')}\n\n"
            
            f"Lesion Analysis Results:\n"
            f"- AI Classification: {lesion.get('prediction', 'Inconclusive')}\n"
            f"- Image Available: {'Yes' if lesion.get('image_path') else 'No'}\n\n"
            
            "Please provide a comprehensive dermatological assessment following the structured format above. "
            "Focus on professional medical guidance while maintaining patient-friendly language. "
            "Include specific recommendations based on the classification result."
        ),
    }
    messages = [system, user]

    prov = _provider()
    if prov == "gemini":
        return _gemini_chat(messages)
    if prov == "azure":
        return _azure_chat(messages)
    if prov == "openai":
        return _openai_chat(messages)
    if prov == "ollama":
        return _ollama_chat(messages)

    # Enhanced dev fallback
    pred = lesion.get("prediction", "unknown").capitalize()
    patient_age = patient.get('age', 'Not specified')
    patient_name = f"{patient.get('first_name', '')} {patient.get('last_name', '')}".strip()
    
    return f"""## Classification Summary
AI analysis indicates: **{pred}** classification for the submitted lesion image. This preliminary assessment is based on computational analysis of visual features and requires professional medical validation.

## Clinical Analysis
**Visual Assessment Findings:**
- AI confidence level varies based on image quality and lesion characteristics
- Classification considers morphological features including symmetry, borders, coloration, and size
- Analysis incorporates established dermatological criteria for lesion evaluation
- Results should be interpreted within clinical context by healthcare professionals

## Risk Factors & Context
**Patient Considerations:**
- Age: {patient_age} (age-related skin changes may influence appearance)
- Individual risk factors require professional assessment
- Personal and family medical history evaluation needed
- Sun exposure history and skin type assessment recommended

## Warning Signs (Monitor Closely)
**ABCDE Criteria - Seek immediate evaluation if you notice:**
- **Asymmetry:** One half doesn't match the other half
- **Border irregularity:** Edges are ragged, notched, or blurred
- **Color variation:** Multiple colors or uneven color distribution
- **Diameter:** Larger than 6mm (pencil eraser size) or growing
- **Evolution:** Any change in size, shape, color, elevation, or symptoms

**Additional Concerning Symptoms:**
- Bleeding or oozing without injury
- Persistent itching or tenderness
- New pigmented lesions appearing suddenly
- Existing moles changing rapidly (weeks to months)

## Recommended Care Plan
**Immediate Actions:**
- Take high-quality photographs for comparison monitoring
- Protect lesion from sun exposure and physical irritation
- Document any changes in size, color, or symptoms
- Avoid picking, scratching, or traumatizing the area

**Professional Follow-up:**
- Schedule dermatological evaluation within 2-4 weeks for routine assessment
- Seek urgent evaluation (within 48-72 hours) if warning signs present
- Prepare list of questions and concerns for dermatologist
- Bring photographs showing lesion evolution if available

**Long-term Management:**
- Establish regular full-body skin examination routine
- Perform monthly self-examinations using proper techniques
- Annual dermatological screening recommended for adults
- Maintain sun protection measures consistently

## Educational Information
Understanding your skin health is crucial for early detection of problems. Regular monitoring and professional evaluation create the best outcomes for skin health maintenance. AI tools serve as supplementary screening but cannot replace comprehensive dermatological assessment.

## Important Medical Disclaimer
This AI analysis is for informational purposes only and does not constitute medical advice, diagnosis, or treatment recommendation. All skin lesions require evaluation by qualified healthcare professionals. Consult a dermatologist promptly for proper diagnosis and treatment planning."""
