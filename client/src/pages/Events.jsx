import { Navigate } from 'react-router-dom';

// The Events list lives on the home page's Events tab, as in the design.
export default function Events() {
  return <Navigate to="/?tab=events" replace />;
}
