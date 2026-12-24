const baseProps = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.5,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
};
export function BookIcon(props) {
    return (<svg {...baseProps} {...props}>
      <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/>
    </svg>);
}
export function PlanIcon(props) {
    return (<svg {...baseProps} {...props}>
      <rect x="4" y="4" width="16" height="16" rx="3"/>
      <path d="M8.5 12l2.2 2.2L15.5 9.5"/>
    </svg>);
}
export function TutorIcon(props) {
    return (<svg {...baseProps} {...props}>
      <path d="M7 10h10M7 14h6"/>
      <path d="M21 12a8 8 0 0 1-8 8H6l-3 2V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8Z"/>
    </svg>);
}
export function QuizIcon(props) {
    return (<svg {...baseProps} {...props}>
      <circle cx="12" cy="12" r="8"/>
      <circle cx="12" cy="12" r="3"/>
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2"/>
    </svg>);
}
export function CommunityIcon(props) {
    return (<svg {...baseProps} {...props}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
      <circle cx="9" cy="7" r="3.5"/>
      <path d="M22 21v-2a4 4 0 0 0-3-3.87"/>
      <path d="M16 3.13a3.5 3.5 0 0 1 0 6.74"/>
    </svg>);
}
export function TeacherIcon(props) {
    return (<svg {...baseProps} {...props}>
      <rect x="3" y="4" width="18" height="12" rx="2"/>
      <path d="M8 20h8M12 16v4M7 9.5h5M7 12.5h9"/>
    </svg>);
}
export function LanguageIcon(props) {
    return (<svg {...baseProps} {...props}>
      <circle cx="12" cy="12" r="9"/>
      <path d="M3.6 9h16.8M3.6 15h16.8"/>
      <path d="M12 3a13.5 13.5 0 0 1 0 18M12 3a13.5 13.5 0 0 0 0 18"/>
    </svg>);
}
export function CheckIcon(props) {
    return (<svg {...baseProps} {...props}>
      <path d="M5 12.5l4.2 4.2L19 7"/>
    </svg>);
}
export function ChevronDownIcon(props) {
    return (<svg {...baseProps} {...props}>
      <path d="M6 9l6 6 6-6"/>
    </svg>);
}
export function MenuIcon(props) {
    return (<svg {...baseProps} {...props}>
      <path d="M4 7h16M4 12h16M4 17h16"/>
    </svg>);
}
export function CloseIcon(props) {
    return (<svg {...baseProps} {...props}>
      <path d="M6 6l12 12M18 6L6 18"/>
    </svg>);
}
