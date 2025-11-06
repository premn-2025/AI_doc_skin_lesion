from typing import Dict, Iterable, Set
import asyncio
from fastapi import WebSocket


class NotificationHub:
    by_user: Dict[int, Set[WebSocket]] = {}

    @classmethod
    def register(cls, user_id: int, ws: WebSocket):
        cls.by_user.setdefault(user_id, set()).add(ws)

    @classmethod
    def unregister(cls, user_id: int, ws: WebSocket):
        try:
            cls.by_user.get(user_id, set()).discard(ws)
            if not cls.by_user.get(user_id):
                cls.by_user.pop(user_id, None)
        except Exception:
            pass

    @classmethod
    async def send(cls, user_id: int, event: str, payload: dict):
        data = {"event": event, **payload}
        stale: list[WebSocket] = []
        for ws in list(cls.by_user.get(user_id, set())):
            try:
                await ws.send_json(data)
            except Exception:
                stale.append(ws)
        for ws in stale:
            try:
                await ws.close()
            except Exception:
                pass
            cls.unregister(user_id, ws)

    @classmethod
    async def send_many(cls, user_ids: Iterable[int], event: str, payload: dict):
        uniq = set(user_ids)
        if not uniq:
            return
        await asyncio.gather(*(cls.send(uid, event, payload) for uid in uniq))
