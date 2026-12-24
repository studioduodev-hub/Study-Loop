-- Migration 0007: Add room_name and allowed_opponent to chess_rooms for friend-locked Chess matches

ALTER TABLE public.chess_rooms
  ADD COLUMN IF NOT EXISTS room_name text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS allowed_opponent text NOT NULL DEFAULT '';
