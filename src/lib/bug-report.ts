/** The custom validity for the bug report's one-line summary: empty when it can be sent, otherwise the message to show. */
export const titleValidity = (title: string) => (title.trim() ? "" : "한 줄 요약을 적어 주세요.");
