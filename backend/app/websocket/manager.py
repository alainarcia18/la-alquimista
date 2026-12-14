import asyncio
import json
from collections import defaultdict
from fastapi import WebSocket
import redis.asyncio as aioredis


class ConnectionManager:
    def __init__(self) -> None:
        # branch_id (o "all") -> set de conexiones WebSocket activas
        self.active_connections: dict[str, set[WebSocket]] = defaultdict(set)
        self.redis_url: str | None = None
        self._listener_task: asyncio.Task | None = None

    async def connect(self, branch_id: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self.active_connections[branch_id].add(websocket)

    def disconnect(self, branch_id: str, websocket: WebSocket) -> None:
        if branch_id in self.active_connections:
            self.active_connections[branch_id].discard(websocket)
            if not self.active_connections[branch_id]:
                del self.active_connections[branch_id]

    async def _send_to_channel(self, channel: str, message: dict) -> None:
        connections = list(self.active_connections.get(channel, []))
        for ws in connections:
            try:
                await ws.send_json(message)
            except Exception:
                self.disconnect(channel, ws)

    async def broadcast_to_branch(self, branch_id: str, message: dict) -> None:
        # Envía a la sucursal específica y también al canal global "all"
        await self._send_to_channel(branch_id, message)
        if branch_id != "all":
            await self._send_to_channel("all", message)

    async def publish_event(
        self,
        redis_client: aioredis.Redis | None,
        branch_id: str,
        event_type: str,
        data: dict,
    ) -> None:
        payload = {"event": event_type, "branch_id": branch_id, "data": data}
        if redis_client:
            await redis_client.publish(
                f"branch:{branch_id}:events", json.dumps(payload, default=str)
            )
        else:
            await self.broadcast_to_branch(branch_id, payload)

    async def start_redis_listener(self, redis_url: str) -> None:
        self.redis_url = redis_url
        self._listener_task = asyncio.create_task(self._listen_loop())

    async def stop_redis_listener(self) -> None:
        if self._listener_task:
            self._listener_task.cancel()
            try:
                await self._listener_task
            except asyncio.CancelledError:
                pass

    async def _listen_loop(self) -> None:
        if not self.redis_url:
            return
        pubsub_client = aioredis.from_url(self.redis_url, decode_responses=True)
        pubsub = pubsub_client.pubsub()
        await pubsub.psubscribe("branch:*:events")
        try:
            async for message in pubsub.listen():
                if message["type"] == "pmessage":
                    payload = json.loads(message["data"])
                    branch_id = payload.get("branch_id")
                    if branch_id:
                        await self.broadcast_to_branch(branch_id, payload)
        except asyncio.CancelledError:
            pass
        finally:
            await pubsub.punsubscribe("branch:*:events")
            await pubsub_client.aclose()


ws_manager = ConnectionManager()