"use client";

import { useEffect, useRef, useState } from "react";
import {
  ANIM_TOAST_OUT_MS,
  CHEER_TOAST_DURATION_MS,
  CHEER_TOAST_MAX_MS,
} from "@/constants/plaza";
import type { PlazaCheer } from "@/types/plaza";

/**
 * 받은 응원 토스트 묶음 관리.
 * - 떠 있는 토스트가 없으면 대기 중인 응원을 전부 모아 한 토스트로 띄움
 * - 떠 있는 동안 새 응원이 오면 같은 토스트에 합치고 표시 시간을 갱신 (처음부터 최대 CHEER_TOAST_MAX_MS)
 * - 끝나면 합쳐진 응원 모두 onShown으로 알림
 * 계약: cheers의 id는 고유하고, onShown(id)가 오면 부모가 cheers에서 제거해야 함 (안 하면 다시 뜸)
 * group이 비어 있으면 토스트 없음. groupKey는 토스트 한 개당 하나 (🍠 내려오기 등 효과를 1번만 재생하는 키)
 */
export function useCheerToast(
  cheers: PlazaCheer[],
  onShown: (cheerId: string) => void,
) {
  const [group, setGroup] = useState<PlazaCheer[]>([]);
  const [groupKey, setGroupKey] = useState(0);
  const [leaving, setLeaving] = useState(false);

  // 아직 묶이지 않은 새 응원은 렌더 중에 바로 합침
  const known = new Set(group.map((c) => c.id));
  const fresh = cheers.filter((c) => !known.has(c.id));
  if (fresh.length > 0) {
    if (group.length === 0) setGroupKey((k) => k + 1);
    setGroup([...group, ...fresh]);
    setLeaving(false);
  }

  const onShownRef = useRef(onShown);
  useEffect(() => {
    onShownRef.current = onShown;
  }, [onShown]);

  // 토스트가 처음 뜬 시각 (Date.now()는 이펙트 안에서만)
  const startedAt = useRef<number | null>(null);
  useEffect(() => {
    if (group.length === 0) {
      startedAt.current = null;
      return;
    }
    const now = Date.now();
    startedAt.current ??= now;
    const remaining = Math.max(
      0,
      Math.min(CHEER_TOAST_DURATION_MS, CHEER_TOAST_MAX_MS - (now - startedAt.current)),
    );
    const leaveTimer = setTimeout(
      () => setLeaving(true),
      Math.max(0, remaining - ANIM_TOAST_OUT_MS),
    );
    const endTimer = setTimeout(() => {
      startedAt.current = null; // 다음 알림이 이전 시작 시간을 물려받지 않게
      group.forEach((c) => onShownRef.current(c.id));
      setGroup([]);
      setLeaving(false);
    }, remaining);
    return () => {
      clearTimeout(leaveTimer);
      clearTimeout(endTimer);
    };
  }, [group]);

  return { group, groupKey, leaving };
}
