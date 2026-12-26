"use client";

import { useEffect } from "react";
import { campaign } from "./visit";

export function CampaignCapture() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const value = [params.get("utm_source"), params.get("utm_campaign")].filter(Boolean).join("/").slice(0, 80);
    if (value) campaign.set(value);
  }, []);
  return null;
}
