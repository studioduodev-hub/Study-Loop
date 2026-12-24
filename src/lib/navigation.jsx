import {
  Link as RouterLink,
  useLocation,
  useNavigate,
  useSearchParams as useRouterSearchParams,
} from "react-router-dom";
import { useMemo } from "react";
import { triggerStudentRefresh } from "@/lib/student/StudentProvider";

export function useSearchParams() {
  const [params] = useRouterSearchParams();
  return params;
}

export function Link({ href, to, ...rest }) {
  return <RouterLink to={to ?? href ?? "/"} {...rest} />;
}

export default Link;

export function usePathname() {
  return useLocation().pathname;
}

export function useRouter() {
  const navigate = useNavigate();
  return useMemo(
    () => ({
      push: (target) => navigate(target),
      replace: (target) => navigate(target, { replace: true }),
      back: () => navigate(-1),
      refresh: () => triggerStudentRefresh(),
    }),
    [navigate],
  );
}
