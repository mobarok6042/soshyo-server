import type { RequestHandler } from "express";
import { chatInput, describeInput, type AiService } from "./ai.service.js";

export function createAiController(service: AiService) {
  const chat: RequestHandler = async (req, res) => {
    res.json({ reply: await service.chat(chatInput.parse(req.body)) });
  };
  const describe: RequestHandler = async (req, res) => {
    res.json({ description: await service.describe(describeInput.parse(req.body)) });
  };
  return { chat, describe };
}
