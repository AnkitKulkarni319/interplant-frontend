
sap.ui.define([
    "sap/ui/core/mvc/Controller"
], function (Controller) {
    "use strict";

    return Controller.extend(
        "interplant.inventorycontroller.inventorycontroller.controller.InventoryControllerHome",
        {
            onStockOverview: function () {
                this.getOwnerComponent().getRouter().navTo("StockOverview");
            },

            onLowStock: function () {
                this.getOwnerComponent().getRouter().navTo("LowStockMonitoring");
            },

            onStockMovements: function () {
               this.getOwnerComponent().getRouter().navTo("StockMovements");
            },

            onReservations: function () {
                this.getOwnerComponent().getRouter().navTo("ReservationOverview");
            },

            onStockAdjustment: function () {
                this.getOwnerComponent().getRouter().navTo("StockAdjustment");
            }
        }
    );
});
