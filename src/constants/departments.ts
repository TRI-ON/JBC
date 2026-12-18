export interface DepartmentGroup {
  faculty: string;
  departments: readonly string[];
  note?: string;
}

export const DEPARTMENT_GROUPS: readonly DepartmentGroup[] = [
  {
    faculty: "인문사회학부",
    departments: [
      "경영학전공",
      "글로벌무역(국제통상)학전공",
      "미디어커뮤니케이션학전공",
      "문헌정보학전공",
      "공공안전학전공",
      "항공서비스학전공",
    ],
  },
  {
    faculty: "사범학부",
    departments: [
      "유아교육과",
      "유아특수교육과",
      "초등특수교육과",
      "중등특수교육과",
      "특수체육교육과",
    ],
  },
  {
    faculty: "보건의료학부",
    departments: ["동물보건학과"],
  },
  {
    faculty: "미래융합공학부",
    departments: [
      "건축학전공",
      "토목공학전공",
      "게임소프트웨어전공",
      "정보보호학전공",
      "인공지능전공",
      "전기전자공학전공",
      "스마트모빌리티공학전공",
    ],
    note: "토목공학전공은 신입생 모집 중지 상태이나 재학생 기준으로 포함",
  },
  {
    faculty: "문화예술체육학부",
    departments: [
      "산업디자인학전공",
      "만화애니메이션학전공",
      "사진영상학전공",
      "연극영화학전공",
      "실용음악학전공",
      "엔터테인먼트학전공",
      "뷰티·패션비즈니스학전공",
    ],
  },
  {
    faculty: "자율설계학부",
    departments: ["자율설계학부"],
  },
] as const;

export const ALL_DEPARTMENTS = DEPARTMENT_GROUPS.flatMap((g) => g.departments);