package com.dinfolio.tiffin;

import com.dinfolio.common.DateUtil;
import com.dinfolio.tiffin.dto.MonthlyTiffinResponse;
import com.dinfolio.tiffin.dto.TiffinDayDto;
import com.dinfolio.tiffin.dto.ToggleTiffinRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class TiffinService {

    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm");

    private final TiffinEntryRepository tiffinEntryRepository;

    public TiffinService(TiffinEntryRepository tiffinEntryRepository) {
        this.tiffinEntryRepository = tiffinEntryRepository;
    }

    @Transactional(readOnly = true)
    public MonthlyTiffinResponse getMonthlyTiffin(Long userId, String month) {
        YearMonth ym = DateUtil.parseYearMonth(month);
        LocalDate start = ym.atDay(1);
        LocalDate end = ym.atEndOfMonth();

        Map<LocalDate, TiffinEntry> entryMap = tiffinEntryRepository
                .findByUserIdAndEntryDateBetweenOrderByEntryDateAsc(userId, start, end)
                .stream()
                .collect(Collectors.toMap(TiffinEntry::getEntryDate, Function.identity()));

        List<TiffinDayDto> days = new ArrayList<>();
        int totalLunch = 0;
        int totalDinner = 0;
        int daysWithMeals = 0;

        for (LocalDate d = start; !d.isAfter(end); d = d.plusDays(1)) {
            TiffinEntry entry = entryMap.get(d);
            boolean lunch = entry != null && entry.isLunchReceived();
            String lunchTime = entry != null ? entry.getLunchTime() : null;
            String lunchNote = entry != null ? entry.getLunchNote() : null;
            boolean dinner = entry != null && entry.isDinnerReceived();
            String dinnerTime = entry != null ? entry.getDinnerTime() : null;
            String dinnerNote = entry != null ? entry.getDinnerNote() : null;

            if (lunch) totalLunch++;
            if (dinner) totalDinner++;
            if (lunch || dinner) daysWithMeals++;

            days.add(new TiffinDayDto(d, lunch, lunchTime, lunchNote, dinner, dinnerTime, dinnerNote));
        }

        return new MonthlyTiffinResponse(
                ym.toString(),
                totalLunch,
                totalDinner,
                totalLunch + totalDinner,
                daysWithMeals,
                days
        );
    }

    @Transactional
    public TiffinDayDto toggleMeal(Long userId, ToggleTiffinRequest request) {
        String meal = request.mealType().trim().toUpperCase();
        if (!"LUNCH".equals(meal) && !"DINNER".equals(meal)) {
            throw new IllegalArgumentException("mealType must be LUNCH or DINNER");
        }

        TiffinEntry entry = tiffinEntryRepository
                .findByUserIdAndEntryDate(userId, request.date())
                .orElseGet(() -> new TiffinEntry(userId, request.date()));

        String nowIst = LocalTime.now(DateUtil.IST_ZONE).format(TIME_FMT);

        if ("LUNCH".equals(meal)) {
            boolean nextState = request.received() != null ? request.received() : !entry.isLunchReceived();
            entry.setLunchReceived(nextState);
            if (nextState) {
                String timeVal = (request.time() != null && !request.time().isBlank())
                        ? request.time().trim()
                        : (entry.getLunchTime() != null ? entry.getLunchTime() : nowIst);
                entry.setLunchTime(timeVal);
                if (request.note() != null) {
                    String trimmed = request.note().trim();
                    entry.setLunchNote(trimmed.isEmpty() ? null : trimmed);
                }
            } else {
                entry.setLunchTime(null);
                entry.setLunchNote(null);
            }
        } else {
            boolean nextState = request.received() != null ? request.received() : !entry.isDinnerReceived();
            entry.setDinnerReceived(nextState);
            if (nextState) {
                String timeVal = (request.time() != null && !request.time().isBlank())
                        ? request.time().trim()
                        : (entry.getDinnerTime() != null ? entry.getDinnerTime() : nowIst);
                entry.setDinnerTime(timeVal);
                if (request.note() != null) {
                    String trimmed = request.note().trim();
                    entry.setDinnerNote(trimmed.isEmpty() ? null : trimmed);
                }
            } else {
                entry.setDinnerTime(null);
                entry.setDinnerNote(null);
            }
        }

        entry = tiffinEntryRepository.save(entry);

        return new TiffinDayDto(
                entry.getEntryDate(),
                entry.isLunchReceived(),
                entry.getLunchTime(),
                entry.getLunchNote(),
                entry.isDinnerReceived(),
                entry.getDinnerTime(),
                entry.getDinnerNote()
        );
    }
}
