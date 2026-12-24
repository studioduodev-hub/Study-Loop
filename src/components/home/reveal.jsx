import { useEffect, useRef, useState } from "react";
export function Reveal({ children, delayMs = 0, className = "", }) {
    const ref = useRef(null);
    const [visible, setVisible] = useState(false);
    useEffect(() => {
        const node = ref.current;
        if (!node)
            return;
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            const raf = window.requestAnimationFrame(() => setVisible(true));
            return () => window.cancelAnimationFrame(raf);
        }
        const observer = new IntersectionObserver((entries) => {
            for (const entry of entries) {
                if (entry.isIntersecting) {
                    setVisible(true);
                    observer.unobserve(entry.target);
                }
            }
        }, { threshold: 0.1, rootMargin: "0px 0px -24px 0px" });
        observer.observe(node);
        return () => observer.disconnect();
    }, []);
    return (<div ref={ref} style={{ transitionDelay: `${delayMs}ms` }} className={`transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:translate-y-0 motion-reduce:opacity-100 motion-reduce:transition-none ${visible ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"} ${className}`}>
      {children}
    </div>);
}
