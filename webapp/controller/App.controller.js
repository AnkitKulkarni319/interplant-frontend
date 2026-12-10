
sap.ui.define([
    "sap/ui/core/mvc/Controller"
], function (Controller) {
    "use strict";

    return Controller.extend(
        "interplant.inventorycontroller.inventorycontroller.controller.App",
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
                    oRouter.navTo("InventoryControllerHome");
                }

                if (sKey === "stockOverview") {
                    oRouter.navTo("StockOverview");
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

                if (sKey === "stockAdjustment") {
                    oRouter.navTo("StockAdjustment");
                }
                if (sKey === "reverseStockMovement") {
    oRouter.navTo("ReverseStockMovement");
}
            }
        }
    );
});
