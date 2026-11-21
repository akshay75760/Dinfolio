package com.dinfolio.common;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;

public final class DateUtil {

    public static final ZoneId IST_ZONE = ZoneId.of("Asia/Kolkata");

    private DateUtil() {}

    public static LocalDate todayIst() {
        return LocalDate.now(IST_ZONE);
    }

    public static LocalDate currentWeekMonday() {
        return toWeekMonday(todayIst());
    }

    public static LocalDate toWeekMonday(LocalDate date) {
        return date.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    }

    public static YearMonth currentYearMonth() {
        return YearMonth.now(IST_ZONE);
    }

    public static YearMonth parseYearMonth(String ym) {
        if (ym == null || ym.isBlank()) {
            return currentYearMonth();
        }
        return YearMonth.parse(ym);
    }
}
