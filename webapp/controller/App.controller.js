
sap.ui.define([
    "sap/ui/core/mvc/Controller"
], function (Controller) {
    "use strict";

    return Controller.extend(
        "warehouse.readonlyplanner.readonlyplanner.controller.App",
        {

            onToggleSideNavigation: function () {
                var oToolPage = this.byId("toolPage");

                oToolPage.setSideExpanded(
                    !oToolPage.getSideExpanded()
                );
            },

            onItemSelect: function (oEvent) {
                var sKey = oEvent.getParameter("item").getKey();
                var oRouter = this.getOwnerComponent().getRouter();

                if (sKey === "home") {
                    oRouter.navTo("PlannerHome");
                }

                if (sKey === "stockOverview") {
                    oRouter.navTo("StockOverview");
                }

                if (sKey === "stockAvailability") {
                    oRouter.navTo("StockAvailability");
                }

                if (sKey === "lowStock") {
                    oRouter.navTo("LowStockMonitoring");
                }

                if (sKey === "stockMovements") {
                    oRouter.navTo("StockMovements");
                }

                if (sKey === "reservations") {
                    oRouter.navTo("ReservationOverview");
                }

                if (sKey === "transferMonitoring") {
                    oRouter.navTo("TransferMonitoring");
                }
            }
        }
    );
});
