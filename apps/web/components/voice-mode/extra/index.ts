import { registerCardView } from "../cardViews";
import { AppointmentsView, DocumentView, DocumentsView, RefillsView, VisitView } from "./views";

registerCardView("appointments", AppointmentsView);
registerCardView("document", DocumentView);
registerCardView("documents", DocumentsView);
registerCardView("refills", RefillsView);
registerCardView("visit", VisitView);
